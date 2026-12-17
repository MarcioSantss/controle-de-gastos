let isRegisterMode = false;
let isRecoveryMode = false;

function getAuthRedirectUrl() {
    return `${window.location.origin}/app/index.html`;
}

function enterRecoveryMode() {
    isRecoveryMode = true;
    isRegisterMode = false;

    const authTitle = document.getElementById('authTitle');
    const authSubtitle = document.getElementById('authSubtitle');
    const nameGroup = document.getElementById('nameGroup');
    const emailInput = document.getElementById('authEmail');
    const emailGroup = emailInput ? emailInput.closest('.input-group') : null;
    const forgotLink = document.getElementById('forgotLink');
    const btnText = document.getElementById('btnText');
    const formFooter = document.querySelector('.form-footer');

    authTitle.textContent = "Definir nova senha";
    authSubtitle.textContent = "Digite sua nova senha abaixo para recuperar o acesso";
    nameGroup.style.display = "none";
    document.getElementById('regName').required = false;
    if (emailGroup) emailGroup.style.display = "none";
    if (emailInput) emailInput.required = false;
    forgotLink.style.display = "none";
    btnText.textContent = "Salvar Nova Senha";
    if (formFooter) formFooter.style.display = "none";
}

function exitRecoveryMode() {
    isRecoveryMode = false;

    const authTitle = document.getElementById('authTitle');
    const authSubtitle = document.getElementById('authSubtitle');
    const emailInput = document.getElementById('authEmail');
    const emailGroup = emailInput ? emailInput.closest('.input-group') : null;
    const forgotLink = document.getElementById('forgotLink');
    const btnText = document.getElementById('btnText');
    const formFooter = document.querySelector('.form-footer');

    authTitle.textContent = "Seja bem-vindo de volta";
    authSubtitle.textContent = "Insira suas credenciais para acessar sua conta";
    if (emailGroup) emailGroup.style.display = "flex";
    if (emailInput) emailInput.required = true;
    forgotLink.style.display = "block";
    btnText.textContent = "Acessar Painel";
    if (formFooter) formFooter.style.display = "block";
    document.getElementById('authPassword').value = "";
}

function toggleAuthMode() {
    isRegisterMode = !isRegisterMode;

    const authTitle = document.getElementById('authTitle');
    const authSubtitle = document.getElementById('authSubtitle');
    const nameGroup = document.getElementById('nameGroup');
    const forgotLink = document.getElementById('forgotLink');
    const btnText = document.getElementById('btnText');
    const toggleText = document.getElementById('toggleText');
    const toggleAuthModeBtn = document.getElementById('toggleAuthMode');
    const regNameInput = document.getElementById('regName');

    if (isRegisterMode) {
        authTitle.textContent = "Crie sua conta";
        authSubtitle.textContent = "Preencha os dados abaixo para começar a monitorar";
        nameGroup.style.display = "flex";
        forgotLink.style.display = "none";
        btnText.textContent = "Criar Minha Conta";
        toggleText.textContent = "Já possui uma conta?";
        toggleAuthModeBtn.textContent = "Faça login aqui";
        regNameInput.required = true;
    } else {
        authTitle.textContent = "Seja bem-vindo de volta";
        authSubtitle.textContent = "Insira suas credenciais para acessar sua conta";
        nameGroup.style.display = "none";
        forgotLink.style.display = "block";
        btnText.textContent = "Acessar Painel";
        toggleText.textContent = "Não tem uma conta?";
        toggleAuthModeBtn.textContent = "Cadastre-se gratuitamente";
        regNameInput.required = false;
        regNameInput.value = "";
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const client = await initSupabaseClient();

    if (client) {
        if (window.location.hash.includes('type=recovery')) {
            enterRecoveryMode();
        }
        client.auth.onAuthStateChange((event) => {
            if (event === 'PASSWORD_RECOVERY') {
                enterRecoveryMode();
            }
        });
    }

    const authEmailInput = document.getElementById('authEmail');
    const authAvatarPreview = document.getElementById('authAvatarPreview');
    if (authEmailInput && authAvatarPreview) {
        let timerAvatar = null;
        const atualizarPreviewAvatar = () => {
            const emailVal = authEmailInput.value.trim();
            if (!emailVal || !emailVal.includes('@')) {
                authAvatarPreview.innerHTML = '<span class="avatar-initials">👤</span>';
                return;
            }
            renderizarAvatar(authAvatarPreview, emailVal.split('@')[0], emailVal, '');
        };
        authEmailInput.addEventListener('blur', atualizarPreviewAvatar);
        authEmailInput.addEventListener('input', () => {
            clearTimeout(timerAvatar);
            timerAvatar = setTimeout(atualizarPreviewAvatar, 500);
        });
    }

    const togglePasswordBtn = document.getElementById('togglePassword');
    const authPasswordInput = document.getElementById('authPassword');
    if (togglePasswordBtn && authPasswordInput) {
        togglePasswordBtn.addEventListener('click', () => {
            const isHidden = authPasswordInput.type === 'password';
            authPasswordInput.type = isHidden ? 'text' : 'password';
            togglePasswordBtn.textContent = isHidden ? '🙈' : '👁️';
            togglePasswordBtn.title = isHidden ? 'Ocultar senha' : 'Mostrar senha';
            togglePasswordBtn.setAttribute('aria-label', togglePasswordBtn.title);
        });
    }

    const forgotLink = document.getElementById('forgotLink');
    if (forgotLink) {
        forgotLink.addEventListener('click', async (e) => {
            e.preventDefault();
            const supa = await initSupabaseClient();
            if (!supa) {
                alert("Recuperação de senha requer o Supabase Auth configurado.");
                return;
            }
            const emailDigitado = document.getElementById('authEmail').value.trim();
            const email = emailDigitado || prompt("Digite o e-mail da sua conta para receber o link de recuperação:");
            if (!email) return;

            const { error } = await supa.auth.resetPasswordForEmail(email, {
                redirectTo: getAuthRedirectUrl()
            });
            if (error) {
                const msg = error.message.toLowerCase().includes("rate limit")
                    ? "Limite de envio de e-mails do Supabase atingido (2 por hora no plano padrão). Aguarde um pouco ou configure um SMTP próprio no Supabase."
                    : error.message;
                alert(`Ops! ${msg}`);
            } else {
                alert("Enviamos um link de recuperação para o seu e-mail! Abra o link no mesmo navegador.");
            }
        });
    }
});

async function handleAuth(event) {
    event.preventDefault();

    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    const btnSubmit = document.getElementById('btnSubmit');

    btnSubmit.disabled = true;
    btnSubmit.style.opacity = "0.7";

    try {
        const client = await initSupabaseClient();

        if (client) {
            if (isRecoveryMode) {
                if (password.length < 6) {
                    throw new Error("A nova senha precisa ter pelo menos 6 caracteres.");
                }
                const { error } = await client.auth.updateUser({ password });
                if (error) throw new Error(error.message);

                alert("Senha atualizada com sucesso! Faça login com sua nova senha.");
                window.history.replaceState(null, "", window.location.pathname);
                await client.auth.signOut();
                exitRecoveryMode();
                return;
            }

            if (isRegisterMode) {
                const nome = document.getElementById('regName').value.trim();
                const { data, error } = await client.auth.signUp({
                    email,
                    password,
                    options: {
                        data: { nome },
                        emailRedirectTo: getAuthRedirectUrl()
                    }
                });
                if (error) throw new Error(error.message);

                if (data.session) {
                    guardarSessao(data.session.access_token, nome || email, email);
                    window.location.href = "painel.html";
                } else {
                    alert("Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.");
                    toggleAuthMode();
                }
            } else {
                const { data, error } = await client.auth.signInWithPassword({ email, password });
                if (error) throw new Error(error.message);

                const nomeUsuario =
                    (data.user && data.user.user_metadata && data.user.user_metadata.nome) ||
                    email.split("@")[0];
                const avatarUrl =
                    (data.user && data.user.user_metadata && (data.user.user_metadata.avatar_url || data.user.user_metadata.picture)) ||
                    "";
                guardarSessao(data.session.access_token, nomeUsuario, data.user.email || email, avatarUrl);
                window.location.href = "painel.html";
            }
            return;
        }

        // Fallback local (caso Supabase ainda não esteja configurado no .env)
        if (isRegisterMode) {
            const nome = document.getElementById('regName').value.trim();

            const response = await fetch(`${API_URL}/usuarios/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nome, email, password })
            });

            if (!response.ok) {
                throw new Error(await lerErroApi(response, "Erro ao realizar o cadastro."));
            }

            await response.json();
            alert("Conta criada com sucesso! Faça o seu login agora.");
            toggleAuthMode();
        } else {
            const response = await fetch(`${API_URL}/usuarios/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            if (!response.ok) {
                throw new Error(await lerErroApi(response, "E-mail ou senha incorretos."));
            }

            const data = await response.json();
            guardarSessao(data.token, data.usuario, data.email);
            window.location.href = "painel.html";
        }
    } catch (error) {
        alert(`Ops! ${traduzirErroRede(error)}`);
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.style.opacity = "1";
    }
}
