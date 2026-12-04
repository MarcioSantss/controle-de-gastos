let isRegisterMode = false;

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

document.addEventListener('DOMContentLoaded', () => {
    const forgotLink = document.getElementById('forgotLink');
    if (forgotLink) {
        forgotLink.addEventListener('click', (e) => {
            e.preventDefault();
            alert("Recuperação de senha ainda não disponível. Crie uma nova conta ou contate o suporte.");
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
