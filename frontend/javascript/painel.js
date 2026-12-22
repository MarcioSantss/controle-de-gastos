// Garante a segurança: se tentar acessar sem token, volta para o login
verificarAutenticacao();

let transacoes = [];
let categorias = [];
let gastosChartInstance = null;
let transacaoEmEdicaoId = null;

window.onload = async () => {
    const client = await initSupabaseClient();
    if (client) {
        const { data } = await client.auth.getSession();
        if (!data || !data.session) {
            await encerrarSessao();
            return;
        }
        const user = data.session.user;
        const nomeSupa = (user.user_metadata && user.user_metadata.nome) || obterUsuarioSalvo();
        const avatarSupa =
            (user.user_metadata && (user.user_metadata.avatar_url || user.user_metadata.picture)) ||
            obterAvatarSalvo();
        guardarSessao(data.session.access_token, nomeSupa, user.email || obterEmailSalvo(), avatarSupa);
    }

    await atualizarCabecalhoEPerfil();

    // Define data padrão como hoje
    const txtData = document.getElementById('txtData');
    if (txtData && !txtData.value) {
        txtData.value = new Date().toISOString().split('T')[0];
    }

    await carregarCategorias();
    await carregarTransacoes();
};

async function atualizarCabecalhoEPerfil() {
    const nomeUsuario = obterUsuarioSalvo();
    const emailUsuario = obterEmailSalvo();
    const avatarSalvo = obterAvatarSalvo();

    document.getElementById('userName').textContent = nomeUsuario;

    const headerUserName = document.getElementById('headerUserName');
    const headerUserEmail = document.getElementById('headerUserEmail');
    if (headerUserName) headerUserName.textContent = nomeUsuario;
    if (headerUserEmail) headerUserEmail.textContent = emailUsuario || "Conta local";

    const perfilNome = document.getElementById('perfilNome');
    const perfilEmail = document.getElementById('perfilEmail');
    const perfilApi = document.getElementById('perfilApi');
    if (perfilNome) perfilNome.textContent = nomeUsuario;
    if (perfilEmail) perfilEmail.textContent = emailUsuario || "Não informado";
    if (perfilApi) perfilApi.textContent = API_URL;

    const btnRemover = document.getElementById('btnRemoverFoto');
    if (btnRemover) {
        btnRemover.style.display = avatarSalvo ? 'inline-block' : 'none';
    }

    await Promise.all([
        renderizarAvatar(document.getElementById('headerAvatar'), nomeUsuario, emailUsuario, avatarSalvo),
        renderizarAvatar(document.getElementById('perfilAvatar'), nomeUsuario, emailUsuario, avatarSalvo)
    ]);
}

function redimensionarImagemDataUrl(file, maxSize = 160) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.8));
            };
            img.onerror = () => reject(new Error("Arquivo de imagem inválido."));
            img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error("Erro ao ler o arquivo."));
        reader.readAsDataURL(file);
    });
}

async function alterarFotoPerfil(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    try {
        const dataUrl = await redimensionarImagemDataUrl(file, 160);
        const client = await initSupabaseClient();
        if (client) {
            const { error } = await client.auth.updateUser({ data: { avatar_url: dataUrl } });
            if (error) throw new Error(error.message);
        }
        guardarSessao(obterTokenSalvo(), obterUsuarioSalvo(), obterEmailSalvo(), dataUrl);
        await atualizarCabecalhoEPerfil();
    } catch (error) {
        alert(`Erro ao atualizar foto: ${traduzirErroRede(error)}`);
    } finally {
        event.target.value = "";
    }
}

async function removerFotoPerfil() {
    try {
        const client = await initSupabaseClient();
        if (client) {
            const { error } = await client.auth.updateUser({ data: { avatar_url: "" } });
            if (error) throw new Error(error.message);
        }
        guardarSessao(obterTokenSalvo(), obterUsuarioSalvo(), obterEmailSalvo(), "");
        await atualizarCabecalhoEPerfil();
    } catch (error) {
        alert(`Erro ao remover foto: ${traduzirErroRede(error)}`);
    }
}

function atualizarStatusApi(online) {
    const badge = document.getElementById('envBadge');
    if (!badge) return;

    badge.classList.remove('online', 'offline');
    if (online) {
        badge.classList.add('online');
        badge.innerHTML = '<span class="status-dot"></span> API Online';
    } else {
        badge.classList.add('offline');
        badge.innerHTML = '<span class="status-dot"></span> API Offline';
    }
}

async function carregarCategorias() {
    try {
        const response = await fetch(`${API_URL}/categorias/`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${obterTokenSalvo()}` }
        });

        if (response.status === 401) {
            encerrarSessao();
            return;
        }
        if (!response.ok) throw new Error(await lerErroApi(response, "Erro ao carregar categorias."));

        categorias = await response.json();
        atualizarStatusApi(true);
        povoarSelectCategorias();
        renderizarListaCategorias();
    } catch (error) {
        atualizarStatusApi(false);
        console.error(traduzirErroRede(error));
    }
}

function povoarSelectCategorias() {
    const select = document.getElementById('txtCategoria');
    if (!select) return;

    select.innerHTML = '<option value="" disabled selected>Selecione uma categoria</option>';

    categorias.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat.nome;
        option.textContent = `${cat.icone} ${cat.nome}`;
        select.appendChild(option);
    });
}

function renderizarListaCategorias() {
    const container = document.getElementById('listaCategorias');
    if (!container) return;

    container.innerHTML = '';
    categorias.forEach(cat => {
        const chip = document.createElement('div');
        chip.className = 'category-chip';

        const label = document.createElement('span');
        label.textContent = `${cat.icone} ${cat.nome}`;
        chip.appendChild(label);

        if (!cat.padrao && cat.id !== null) {
            const btnRem = document.createElement('button');
            btnRem.type = 'button';
            btnRem.className = 'btn-remove-cat';
            btnRem.title = 'Remover categoria personalizada';
            btnRem.textContent = '×';
            btnRem.addEventListener('click', () => deletarCategoria(cat.id));
            chip.appendChild(btnRem);
        }

        container.appendChild(chip);
    });
}

function irParaNovaCategoria() {
    switchTab('categorias');
    const input = document.getElementById('txtNovaCategoriaNome');
    if (input) input.focus();
}

async function adicionarCategoria(event) {
    event.preventDefault();

    const nomeInput = document.getElementById('txtNovaCategoriaNome');
    const iconeInput = document.getElementById('txtNovaCategoriaIcone');
    const btn = document.getElementById('btnAdicionarCategoria');

    const nome = nomeInput.value.trim();
    const icone = iconeInput.value.trim() || '✨';
    if (!nome) return;

    btn.disabled = true;
    try {
        const response = await fetch(`${API_URL}/categorias/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${obterTokenSalvo()}`
            },
            body: JSON.stringify({ nome, icone })
        });

        if (response.status === 401) {
            await encerrarSessao();
            return;
        }
        if (!response.ok) {
            throw new Error(await lerErroApi(response, "Não foi possível adicionar a categoria."));
        }

        nomeInput.value = '';
        iconeInput.value = '✨';
        await carregarCategorias();
    } catch (error) {
        alert(`Erro: ${traduzirErroRede(error)}`);
    } finally {
        btn.disabled = false;
    }
}

async function deletarCategoria(id) {
    if (!confirm("Deseja remover esta categoria personalizada?")) return;

    try {
        const response = await fetch(`${API_URL}/categorias/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${obterTokenSalvo()}` }
        });

        if (response.status === 401) {
            await encerrarSessao();
            return;
        }
        if (!response.ok) {
            throw new Error(await lerErroApi(response, "Não foi possível remover a categoria."));
        }

        await carregarCategorias();
    } catch (error) {
        alert(`Erro: ${traduzirErroRede(error)}`);
    }
}

async function carregarTransacoes() {
    try {
        const response = await fetch(`${API_URL}/transacoes/`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${obterTokenSalvo()}` }
        });

        if (response.status === 401) {
            encerrarSessao();
            return;
        }
        if (!response.ok) throw new Error(await lerErroApi(response, "Erro ao carregar transações."));

        transacoes = await response.json();
        atualizarStatusApi(true);

        calcularResumoFinanceiro();
        renderizarTabelaTransacoes();
        renderizarGraficoGastos();
    } catch (error) {
        atualizarStatusApi(false);
        console.error(traduzirErroRede(error));
        const tbody = document.querySelector('.data-table tbody');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--danger);">${traduzirErroRede(error)}</td></tr>`;
        }
    }
}

function calcularResumoFinanceiro() {
    let totalEntradas = 0;
    let totalSaidas = 0;

    transacoes.forEach(t => {
        if (t.tipo === 'entrada') {
            totalEntradas += t.valor;
        } else {
            totalSaidas += t.valor;
        }
    });

    const saldoLiquido = totalEntradas - totalSaidas;

    document.querySelector('.card-entrada .card-value').textContent = formatarMoeda(totalEntradas);
    document.querySelector('.card-saida .card-value').textContent = formatarMoeda(totalSaidas);

    const cardSaldo = document.querySelector('.card-saldo .card-value');
    cardSaldo.textContent = formatarMoeda(saldoLiquido);
    cardSaldo.style.color = saldoLiquido >= 0 ? '#10b981' : '#ef4444';
}

function renderizarTabelaTransacoes() {
    const tbody = document.querySelector('.data-table tbody');
    if (!tbody) return;

    const busca = (document.getElementById('filtroBusca')?.value || '').trim().toLowerCase();
    const tipoFiltro = document.getElementById('filtroTipo')?.value || 'todos';

    const listaFiltrada = transacoes.filter(t => {
        const bateTipo = tipoFiltro === 'todos' || t.tipo === tipoFiltro;
        const bateBusca = !busca ||
            String(t.descricao).toLowerCase().includes(busca) ||
            String(t.categoria).toLowerCase().includes(busca);
        return bateTipo && bateBusca;
    });

    if (listaFiltrada.length === 0) {
        const msg = transacoes.length === 0
            ? 'Nenhum lançamento encontrado. Comece adicionando um acima!'
            : 'Nenhum lançamento corresponde aos filtros aplicados.';
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--text-secondary);">${msg}</td></tr>`;
        return;
    }

    tbody.innerHTML = '';

    listaFiltrada.forEach(t => {
        const dataObj = new Date(`${t.data}T00:00:00`);
        const dataFormatada = Number.isNaN(dataObj.getTime()) ? t.data : dataObj.toLocaleDateString('pt-BR');
        const classeTipo = t.tipo === 'entrada' ? 'text-success' : 'text-danger';
        const sinal = t.tipo === 'entrada' ? '' : '- ';

        const tr = document.createElement('tr');

        const tdData = document.createElement('td');
        tdData.textContent = dataFormatada;

        const tdDesc = document.createElement('td');
        tdDesc.textContent = t.descricao;

        const tdCat = document.createElement('td');
        tdCat.textContent = t.categoria;

        const tdTipo = document.createElement('td');
        tdTipo.className = classeTipo;
        tdTipo.textContent = t.tipo.toUpperCase();

        const tdValor = document.createElement('td');
        tdValor.className = `font-bold ${classeTipo}`;
        tdValor.textContent = `${sinal}${formatarMoeda(t.valor)}`;

        const tdAcoes = document.createElement('td');
        tdAcoes.style.whiteSpace = 'nowrap';

        const btnEdit = document.createElement('button');
        btnEdit.type = 'button';
        btnEdit.title = 'Editar lançamento';
        btnEdit.style.cssText = 'background:none; border:none; cursor:pointer; font-size:1.05rem; margin-right:8px;';
        btnEdit.textContent = '✏️';
        btnEdit.addEventListener('click', () => iniciarEdicaoTransacao(t));

        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.title = 'Excluir lançamento';
        btnDel.style.cssText = 'background:none; border:none; cursor:pointer; font-size:1.1rem;';
        btnDel.textContent = '🗑️';
        btnDel.addEventListener('click', () => deletarTransacao(t.id));

        tdAcoes.append(btnEdit, btnDel);

        tr.append(tdData, tdDesc, tdCat, tdTipo, tdValor, tdAcoes);
        tbody.appendChild(tr);
    });
}

function renderizarGraficoGastos() {
    const canvas = document.getElementById('gastosChart');
    const emptyState = document.getElementById('chartEmptyState');
    if (!canvas || typeof Chart === 'undefined') return;

    const grupos = {};
    transacoes.forEach(t => {
        const chave = `${t.tipo}::${t.categoria}`;
        if (!grupos[chave]) {
            grupos[chave] = {
                label: `${t.categoria} (${t.tipo === 'entrada' ? 'Entrada' : 'Saída'})`,
                tipo: t.tipo,
                valor: 0
            };
        }
        grupos[chave].valor += t.valor;
    });

    const itens = Object.values(grupos);

    if (gastosChartInstance) {
        gastosChartInstance.destroy();
        gastosChartInstance = null;
    }

    if (itens.length === 0) {
        canvas.style.display = 'none';
        if (emptyState) emptyState.style.display = 'block';
        return;
    }

    if (emptyState) emptyState.style.display = 'none';
    canvas.style.display = 'block';

    const tonsVerdes = ['#10b981', '#34d399', '#059669', '#6ee7b7', '#047857'];
    const tonsVermelhos = ['#ef4444', '#f87171', '#dc2626', '#fca5a5', '#b91c1c'];
    let idxVerde = 0;
    let idxVermelho = 0;

    const labels = itens.map(item => item.label);
    const valores = itens.map(item => item.valor);
    const cores = itens.map(item => {
        if (item.tipo === 'entrada') {
            const cor = tonsVerdes[idxVerde % tonsVerdes.length];
            idxVerde += 1;
            return cor;
        }
        const cor = tonsVermelhos[idxVermelho % tonsVermelhos.length];
        idxVermelho += 1;
        return cor;
    });

    gastosChartInstance = new Chart(canvas, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data: valores,
                backgroundColor: cores,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#f4f4f5', boxWidth: 12 }
                }
            }
        }
    });
}

function iniciarEdicaoTransacao(transacao) {
    transacaoEmEdicaoId = transacao.id;
    document.getElementById('txtDescricao').value = transacao.descricao;
    document.getElementById('txtValor').value = transacao.valor;
    document.getElementById('txtTipo').value = transacao.tipo;
    document.getElementById('txtCategoria').value = transacao.categoria;
    document.getElementById('txtData').value = transacao.data;

    document.getElementById('formTransacaoTitulo').textContent = '✏️ Editar Transação';
    document.getElementById('btnSalvarTransacao').textContent = 'Atualizar Lançamento';
    document.getElementById('btnCancelarEdicao').style.display = 'inline-block';
    document.getElementById('txtDescricao').focus();
}

function cancelarEdicao() {
    transacaoEmEdicaoId = null;
    document.getElementById('formTransacao').reset();
    document.getElementById('txtData').value = new Date().toISOString().split('T')[0];
    document.getElementById('formTransacaoTitulo').textContent = '➕ Nova Transação';
    document.getElementById('btnSalvarTransacao').textContent = 'Salvar Lançamento';
    document.getElementById('btnCancelarEdicao').style.display = 'none';
}

async function addTransacaoReal(event) {
    event.preventDefault();

    const descricao = document.getElementById('txtDescricao').value.trim();
    const valor = parseFloat(document.getElementById('txtValor').value);
    const tipo = document.getElementById('txtTipo').value;
    const categoria = document.getElementById('txtCategoria').value;
    const dataInput = document.getElementById('txtData').value;
    const data = dataInput || new Date().toISOString().split('T')[0];

    const isEditing = transacaoEmEdicaoId !== null;
    const url = isEditing ? `${API_URL}/transacoes/${transacaoEmEdicaoId}` : `${API_URL}/transacoes/`;
    const method = isEditing ? 'PUT' : 'POST';

    try {
        const response = await fetch(url, {
            method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${obterTokenSalvo()}`
            },
            body: JSON.stringify({ descricao, valor, tipo, categoria, data })
        });

        if (response.status === 401) {
            encerrarSessao();
            return;
        }
        if (!response.ok) {
            throw new Error(await lerErroApi(response, isEditing ? "Falha ao atualizar o lançamento." : "Falha ao salvar o lançamento."));
        }

        cancelarEdicao();
        await carregarTransacoes();
    } catch (error) {
        alert(`Erro: ${traduzirErroRede(error)}`);
    }
}

async function deletarTransacao(id) {
    if (!confirm("Tem certeza que deseja excluir este lançamento?")) return;

    try {
        const response = await fetch(`${API_URL}/transacoes/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${obterTokenSalvo()}` }
        });

        if (response.status === 401) {
            encerrarSessao();
            return;
        }
        if (!response.ok) {
            throw new Error(await lerErroApi(response, "Não foi possível excluir."));
        }

        if (transacaoEmEdicaoId === id) {
            cancelarEdicao();
        }
        await carregarTransacoes();
    } catch (error) {
        alert(traduzirErroRede(error));
    }
}

function exportarCSV() {
    if (transacoes.length === 0) {
        alert("Não há transações para exportar.");
        return;
    }
    const cabecalho = "Data,Descricao,Categoria,Tipo,Valor\n";
    const linhas = transacoes.map(t =>
        `${t.data},"${String(t.descricao).replace(/"/g, '""')}",${t.categoria},${t.tipo},${t.valor}`
    ).join("\n");
    const blob = new Blob([cabecalho + linhas], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'transacoes-financaspro.csv';
    link.click();
    URL.revokeObjectURL(url);
}

function formatarMoeda(valor) {
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function switchTab(tabId, evt) {
    if (evt) evt.preventDefault();

    document.querySelectorAll('.content-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));

    const activeSection = document.getElementById(`sec-${tabId}`);
    if (activeSection) activeSection.classList.add('active');
    if (evt && evt.currentTarget) {
        evt.currentTarget.classList.add('active');
    } else {
        const navMatch = document.querySelector(`.nav-item[onclick*="'${tabId}'"]`);
        if (navMatch) navMatch.classList.add('active');
    }
}

async function logoutVisual() {
    if (confirm("Deseja realmente sair da conta?")) {
        await encerrarSessao();
    }
}
