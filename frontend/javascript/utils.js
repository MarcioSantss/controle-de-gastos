// Detecta automaticamente se está rodando localmente ou em produção
const isLocalHost =
    window.location.protocol === "file:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

const isServedByBackend =
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") &&
    window.location.port &&
    window.location.port !== "5500" &&
    window.location.port !== "5173";

const API_URL = isServedByBackend
    ? window.location.origin
    : (isLocalHost ? "http://127.0.0.1:8000" : "https://controllerforgasts.onrender.com");

let supabaseClient = null;
let supabaseInitPromise = null;

async function initSupabaseClient() {
    if (supabaseInitPromise) return supabaseInitPromise;

    supabaseInitPromise = (async () => {
        try {
            const response = await fetch(`${API_URL}/config`);
            if (!response.ok) return null;
            const cfg = await response.json();
            if (cfg.supabaseEnabled && cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase) {
                supabaseClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
                return supabaseClient;
            }
        } catch (err) {
            console.warn("Configuração Supabase indisponível, usando modo local.", err);
        }
        return null;
    })();

    return supabaseInitPromise;
}

// Salva os dados de autenticação no navegador após um login bem-sucedido
function guardarSessao(token, usuario, email, avatarUrl = "") {
    localStorage.setItem("@FinancasPro:token", token);
    localStorage.setItem("@FinancasPro:usuario", usuario);
    localStorage.setItem("@FinancasPro:email", email);
    if (avatarUrl) {
        localStorage.setItem("@FinancasPro:avatar", avatarUrl);
    } else {
        localStorage.removeItem("@FinancasPro:avatar");
    }
}

// Recupera o Token salvo para usar nas rotas protegidas (Transações e Categorias)
function obterTokenSalvo() {
    return localStorage.getItem("@FinancasPro:token");
}

// Recupera o nome do usuário para exibir no cabeçalho do painel
function obterUsuarioSalvo() {
    return localStorage.getItem("@FinancasPro:usuario") || "Usuário";
}

// Recupera o e-mail do usuário salvo
function obterEmailSalvo() {
    return localStorage.getItem("@FinancasPro:email") || "";
}

// Recupera a URL/DataURL da foto do usuário salva
function obterAvatarSalvo() {
    return localStorage.getItem("@FinancasPro:avatar") || "";
}

// Gera hash SHA-256 para consultar a foto pública (Gravatar) vinculada ao e-mail
async function gerarUrlGravatar(email) {
    const emailLimpo = (email || "").trim().toLowerCase();
    if (!emailLimpo || !window.crypto || !window.crypto.subtle) return "";

    const bytes = new TextEncoder().encode(emailLimpo);
    const hashBuffer = await window.crypto.subtle.digest("SHA-256", bytes);
    const hashHex = Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, "0"))
        .join("");

    return `https://www.gravatar.com/avatar/${hashHex}?s=160&d=404`;
}

function obterIniciais(nome, email) {
    const base = (nome || email || "U").trim();
    const partes = base.split(/\s+/).filter(Boolean);
    if (partes.length >= 2) {
        return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
    }
    return base.slice(0, 2).toUpperCase();
}

// Renderiza foto (avatar customizado, do Google/Supabase ou Gravatar do e-mail) com fallback para iniciais
async function renderizarAvatar(container, nome, email, customAvatarUrl = "") {
    if (!container) return;

    const iniciais = obterIniciais(nome, email);
    const mostrarIniciais = () => {
        container.innerHTML = "";
        const span = document.createElement("span");
        span.className = "avatar-initials";
        span.textContent = iniciais;
        container.appendChild(span);
    };

    const urlFinal = customAvatarUrl || (await gerarUrlGravatar(email));
    if (!urlFinal) {
        mostrarIniciais();
        return;
    }

    const img = document.createElement("img");
    img.src = urlFinal;
    img.alt = nome || email || "Foto do usuário";
    img.referrerPolicy = "no-referrer";
    img.onload = () => {
        container.innerHTML = "";
        container.appendChild(img);
    };
    img.onerror = () => {
        mostrarIniciais();
    };
}

// Limpa os dados do navegador quando o usuário clica em "Sair"
async function encerrarSessao() {
    try {
        const client = await initSupabaseClient();
        if (client) {
            await client.auth.signOut();
        }
    } catch (err) {
        console.warn("Erro ao encerrar sessão no Supabase:", err);
    }
    localStorage.removeItem("@FinancasPro:token");
    localStorage.removeItem("@FinancasPro:usuario");
    localStorage.removeItem("@FinancasPro:email");
    localStorage.removeItem("@FinancasPro:avatar");
    window.location.href = "index.html";
}

// Verifica se o usuário está logado. Se não estiver, redireciona para o login
function verificarAutenticacao() {
    const token = obterTokenSalvo();
    if (!token) {
        window.location.href = "index.html";
    }
}

// Lê mensagem de erro da API com segurança (mesmo se a resposta não for JSON)
async function lerErroApi(response, mensagemPadrao) {
    try {
        const data = await response.json();
        return data.detail || mensagemPadrao;
    } catch {
        return `${mensagemPadrao} (HTTP ${response.status})`;
    }
}

// Traduz erros de rede ("Failed to fetch") em mensagens claras para o usuário
function traduzirErroRede(error) {
    if (error instanceof TypeError || (error.message && error.message.toLowerCase().includes("fetch"))) {
        return `Não foi possível conectar ao servidor (${API_URL}). Verifique se o backend está em execução.`;
    }
    return error.message || "Erro inesperado.";
}
