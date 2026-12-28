/*
 * Barra Tribuna - Tribuna Tribal Wars
 * Painel de scripts para a barra de acesso rápido do Tribal Wars.
 * https://tribunatw.com
 */
(() => {
    'use strict';

    const ID = 'tw-barra-tribuna';
    const VERSION = '1.0.0';
    const KEY = { theme: 'twBarraTheme', pos: 'twBarraPos', favs: 'twBarraFavs', recent: 'twBarraRecent' };
    const MAX_RECENT = 4;
    const $ = window.jQuery;

    if (!$) return alert('Barra Tribuna: abra o jogo antes de usar o script.');

    // Clicar de novo no botão da barra fecha o painel.
    if ($(`#${ID}`).length) return $(`#${ID}, #${ID}-style`).remove();

    /* ---------- Utilidades ---------- */

    const notify = (type, text) => {
        const ui = window.UI;
        if (ui && typeof ui[type] === 'function') return ui[type](text);
        if (type === 'ErrorMessage') alert(text);
    };
    const fail = text => notify('ErrorMessage', text);

    const store = {
        get(key, fallback) {
            let raw = null;
            try {
                raw = localStorage.getItem(key);
                return raw === null ? fallback : JSON.parse(raw);
            } catch {
                // Versões antigas salvavam texto puro (ex.: tema "light").
                return raw === null ? fallback : raw;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem(key, JSON.stringify(value));
            } catch { /* armazenamento indisponível: segue sem salvar */ }
        },
    };

    const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    // Monta o endereço de uma tela do jogo mantendo a aldeia atual e o modo substituto.
    const gameUrl = query => {
        const base = window.game_data && window.game_data.link_base_pure;
        return base ? base + query : `${location.pathname}?screen=${query}`;
    };

    /* ---------- Tipos de ação ---------- */

    // Script externo. `vars` são variáveis globais que o script espera antes de carregar.
    const js = (url, vars) => () => {
        if (vars) Object.assign(window, vars);
        return $.getScript(url).fail(() => fail('Não foi possível carregar o script. Tente de novo em instantes.'));
    };
    // Tela do próprio jogo.
    const page = query => () => { location.href = gameUrl(query); };
    // Link externo, em nova aba.
    const link = url => () => { window.open(url, '_blank', 'noopener'); };

    /* ---------- Scripts próprios ---------- */

    const renomeadorGod = () => {
        if (!location.href.includes('mode=prod')) {
            if (confirm('Você não está na tela certa. Ir agora para a Visualização de Produção?')) {
                location.href = gameUrl('overview_villages&mode=prod');
            }
            return;
        }
        if ($('#ttw-rename').length) return;

        const $gui = $(`<div id="ttw-rename" style="position:fixed;top:100px;left:50%;transform:translateX(-50%);z-index:99998;width:260px;padding:14px;background:#15171c;color:#d4d7dd;border:1px solid #3a3e47;border-radius:10px;box-shadow:0 18px 40px rgba(0,0,0,.55);font:12px/1.5 system-ui,'Segoe UI',sans-serif;text-align:left">
            <div style="font-weight:600;font-size:13px;margin-bottom:10px">Renomeador de Aldeias</div>
            <label style="display:block;margin-bottom:4px">Nome da aldeia</label>
            <input class="ttw-rn-name" type="text" style="width:100%;height:28px;padding:0 8px;background:#0d0e11;color:#d4d7dd;border:1px solid #3a3e47;border-radius:6px;box-sizing:border-box">
            <label style="display:block;margin:10px 0"><input class="ttw-rn-seq" type="checkbox"> Numeração sequencial (01, 02, 03...)</label>
            <label style="display:block;margin-bottom:4px">Velocidade</label>
            <select class="ttw-rn-speed" style="width:100%;height:28px;background:#0d0e11;color:#d4d7dd;border:1px solid #3a3e47;border-radius:6px">
                <option value="300">Devagar</option><option value="150" selected>Médio</option><option value="50">Rápido</option>
            </select>
            <div style="display:flex;gap:8px;margin-top:12px">
                <button class="ttw-rn-go" style="flex:1;height:30px;background:#a33b3b;color:#fff;border:0;border-radius:6px;cursor:pointer">Renomear</button>
                <button class="ttw-rn-close" style="flex:1;height:30px;background:#262930;color:#d4d7dd;border:0;border-radius:6px;cursor:pointer">Fechar</button>
            </div>
        </div>`).appendTo('body');

        $gui.find('.ttw-rn-close').on('click', () => $gui.remove());
        $gui.find('.ttw-rn-go').on('click', () => {
            const name = $.trim($gui.find('.ttw-rn-name').val());
            if (name.length < 3) return fail('O nome deve ter ao menos 3 letras.');
            const numbered = $gui.find('.ttw-rn-seq').prop('checked');
            const speed = parseInt($gui.find('.ttw-rn-speed').val(), 10);
            const rows = $('#production_table tr').slice(1).toArray();
            const width = Math.max(2, String(rows.length).length);

            rows.forEach((row, i) => setTimeout(() => {
                const $row = $(row);
                $row.find('.rename-icon').trigger('click');
                const $input = $row.find('.quickedit-edit input[type=text]');
                const $save = $row.find('.quickedit-edit input[type=button]');
                if (!$input.length || !$save.length) return;
                $input.val(numbered ? `${name} ${String(i + 1).padStart(width, '0')}` : name);
                $save.trigger('click');
            }, speed * 2 * (i + 1)));
            $gui.remove();
        });
    };

    const coletorCoordsSpeed = () => {
        if (!location.href.includes('screen=info_player')) return fail('Execute o script no perfil de algum jogador.');
        const all = [];
        const byContinent = {};
        $('td').filter((_, td) => /^\d+\|\d+$/.test(td.innerHTML)).each((_, td) => {
            const xy = td.innerHTML;
            const [x, y] = xy.split('|').map(Number);
            const entry = `${$(td).parent().find('span.village_anchor.contexted').attr('data-id')}&${xy}`;
            const k = Math.floor(x / 100) + Math.floor(y / 100) * 10;
            all.push(entry);
            (byContinent[k] = byContinent[k] || []).push(entry);
        });
        const area = list => `<textarea cols="80" rows="10">${list.join(',')}</textarea>`;
        const sections = Object.keys(byContinent).sort((a, b) => a - b)
            .map(k => `<br><br>Aldeias do Continente ${k}<br>${area(byContinent[k])}`).join('');
        const popup = window.open('about:blank', 'twcc', 'width=720,height=480,scrollbars=1');
        if (!popup) return fail('O navegador bloqueou a janela. Libere os pop-ups para o jogo e tente de novo.');
        popup.document.open('text/html', 'replace');
        popup.document.write(`<html><head><title>Coletor de Coordenadas</title><meta charset="UTF-8"></head><body><b>Coletor de Coordenadas</b><hr>Todas as Aldeias do Jogador:<br>${area(all)}${sections}</body></html>`);
        popup.document.close();
    };

    const calculadoraMs = () => {
        if ($('#serverMs').length) return;
        if (!$('#date_arrival').length) return fail('Execute o script na tela de confirmar ataque.');
        const stamp = () => `${$('#serverDate').text()} ${$('#serverTime').text()}`;
        const tick = base => setInterval(() => {
            const ms = (1000 + new Date().getMilliseconds() - base) % 1000;
            $('#serverMs').text(`:${`00${ms}`.slice(-3)}`);
        }, 80);
        $('#date_arrival').append('<span id="serverMs" style="color:black;font-weight:bold"></span>');
        const last = stamp();
        const sync = setInterval(() => {
            if (stamp() === last) return;
            clearInterval(sync);
            tick(new Date().getMilliseconds());
        }, 20);
    };

    const calculadoraBt = () => {
        if (!window.Dialog) return fail('Abra o jogo antes de usar a calculadora.');
        const field = 'width:120px;text-align:center';
        window.Dialog.show('ttw_bt', `<div style="min-width:260px;text-align:center">
            <h2 class="popup_box_header">Calculadora de BT e Snipe</h2>
            <p>Hora do ataque (HH:MM:SS)<br><input type="text" id="ttw-bt-hora" placeholder="14:30:00" style="${field}"></p>
            <p>Duração da viagem (HH:MM:SS)<br><input type="text" id="ttw-bt-dur" placeholder="01:15:30" style="${field}"></p>
            <p><input type="button" class="btn" id="ttw-bt-go" value="Calcular"></p>
            <p id="ttw-bt-res" style="font-weight:bold;min-height:34px"></p>
        </div>`);
        const seconds = text => {
            const m = /^(\d{1,3}):([0-5]?\d):([0-5]?\d)$/.exec($.trim(text));
            return m ? m[1] * 3600 + m[2] * 60 + +m[3] : null;
        };
        const clock = total => {
            const day = 86400;
            const t = ((total % day) + day) % day;
            const two = n => String(n).padStart(2, '0');
            const days = Math.floor(total / day);
            const note = days < 0 ? ` (${days === -1 ? 'dia anterior' : `${-days} dias antes`})`
                : days > 0 ? ` (${days === 1 ? 'dia seguinte' : `${days} dias depois`})` : '';
            return `${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}${note}`;
        };
        $('#ttw-bt-go').on('click', () => {
            const at = seconds($('#ttw-bt-hora').val());
            const dur = seconds($('#ttw-bt-dur').val());
            const $res = $('#ttw-bt-res');
            if (at === null || dur === null) return $res.css('color', '#b00000').text('Formato incorreto. Use HH:MM:SS.');
            $res.css('color', '').html(`Back (tropas retornam): ${clock(at + dur)}<br>Snipe (enviar às): ${clock(at - dur)}`);
        });
    };

    // Botões de renomear ataques a chegar e cores na lista de ataques.
    const renomearComandos = () => {
        const FONT_SIZE = 10;
        // [texto do comando, texto do botão, cor do botão, cor da letra]
        const BUTTONS = [
            ['[OK]', 'OK', 'green', 'white'],
            ['[Apoiar]', 'APOIAR', 'brown', 'white'],
            ['[Desviar Tropas]', 'Tirar Tropas', 'dorange', 'white'],
            ['[Tropas Desviadas]', 'Tropas retiradas', 'green', 'white'],
            ['[Renoblar]', 'Renoblar', 'brown', 'white'],
            ['[Renoble OK]', 'Renoblado', 'green', 'white'],
            ['[Paladino]', 'Pala', 'blue', 'white'],
            ['[Snipar]', 'Snipar NT', 'brown', 'white'],
            ['[Snipado]', 'Snipado', 'green', 'white'],
            [' [Ficar de olho]', 'Vigiar', 'black', 'white'],
            [' | Esperar Torre', 'Torre', 'orange', 'white'],
            ['[Fake]', 'Fake', 'white', 'black'],
            ['[Colocar Bandeira DEF]', 'Bandeira', 'brown', 'white'],
        ];
        // cor: [topo do botão / letra, base do botão]
        const COLORS = {
            red: ['#e20606', '#f0e2be'], green: ['#31c908', '#228c05'], blue: ['#0d83dd', '#0860a3'],
            yellow: ['#ffd91c', '#e8c30d'], orange: ['#ef8b10', '#d3790a'], white: ['#ffffff', '#dbdbdb'],
            black: ['#000000', '#2b2b2b'], dorange: ['#9232a8', '#9232a8'], brown: ['#892929', '#892929'],
        };
        const OUTLINE = 'color: white !important; text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000;';
        const labels = BUTTONS.map(button => button[0]);
        const isSupport = row => ($(row).find('img:eq(0)').attr('src') || '').includes('support');
        const paint = (row, background) => {
            $(row).find('td:eq(0)').attr('style', `background: ${background} !important;`);
            $(row).find('a:eq(0)').attr('style', OUTLINE);
        };

        const addButtons = (index, row) => {
            const $box = $('<span class="ttw-rename" style="float:right">');
            BUTTONS.forEach(([label, text, color, textColor]) => {
                $('<button type="button" class="btn">').text(text).attr('title', label)
                    .attr('style', `color: ${COLORS[textColor][0]}; font-size: ${FONT_SIZE}px !important; background: linear-gradient(to bottom, ${COLORS[color][0]} 30%, ${COLORS[color][1]} 10%)`)
                    .on('click', () => {
                        const $row = $(row);
                        $row.find('.rename-icon').trigger('click');
                        const $input = $row.find('input[type=text]');
                        // Os que têm "|" são acrescentados ao nome; os demais substituem a marcação anterior.
                        $input.val(label.includes('|') ? $input.val() + label : `${$input.val().split(' ')[0]} ${label}`);
                        $row.find('input[type=button]').trigger('click');
                        addButtons(index, row);
                    })
                    .appendTo($box);
            });
            $(row).find('.ttw-rename').remove();
            $(row).find('.quickedit-content').append($box);
        };

        const onList = location.href.includes('screen=overview_villages') || location.href.includes('mode=incomings&subtype=attacks');
        if (!onList) {
            const $rows = $('#commands_incomings .command-row').filter((_, row) => !isSupport(row));
            if (!$rows.length) return fail('Nenhum ataque a chegar nesta tela.');
            return $rows.each(addButtons);
        }
        if (window.ttwRenameTimer) return;
        window.ttwRenameTimer = setInterval(() => {
            $('#incomings_table tr.nowrap').each((_, row) => {
                if (isSupport(row)) return paint(row, COLORS.yellow[1]);
                const name = $.trim($(row).find('.quickedit-label').text());
                const single = labels.indexOf(name.includes(' ') ? name.slice(name.indexOf(' ') + 1) : name);
                if (single !== -1) return paint(row, COLORS[BUTTONS[single][2]][0]);
                for (const [first, , colorA] of BUTTONS) {
                    for (const [second, , colorB] of BUTTONS) {
                        if (!name.includes(first + second)) continue;
                        const a = COLORS[colorA][0];
                        const b = COLORS[colorB][0];
                        return paint(row, `repeating-linear-gradient(45deg, ${a}, ${a} 10px, ${b} 10px, ${b} 20px)`);
                    }
                }
                paint(row, COLORS.red[1]);
            });
        }, 250);
    };

    const filtrarCoordenadas = () => fetch('https://raw.githubusercontent.com/glivio21/Filtrar-Coordenadas/main/coord-filter.js')
        .then(res => {
            if (!res.ok) throw new Error(`resposta ${res.status}`);
            return res.text();
        })
        .then(code => Function(code)())
        .catch(err => fail(`Erro ao carregar o script: ${err.message}`));

    /* ---------- Catálogo ---------- */
    // Cada script: [nome, ação, onde usar (opcional)]

    const BALANCER = { settings: { highFarm: 23000, lowPoints: 2000, builtOutPercentage: .25, needsMorePercentage: .85 } };

    const CATEGORIES = [
        {
            title: 'Edifícios',
            icon: '<path d="M3 21h18M5 21V9l7-5 7 5v12M10 21v-6h4v6"/>',
            scripts: [
                ['Bem-vindo', page('welcome&intro=1&oscreen=overview')],
                ['Edifícios', js('https://twscripts.dev/scripts/redirector.js')],
                ['Recrutar Tropas', page('train')],
                ['Edifício Principal', page('main')],
                ['Praça de Reunião', page('place')],
                ['Academia', page('snob')],
                ['Ferreiro', page('smith')],
                ['Mercado', page('market')],
                ['Estátua', page('statue')],
                ['Tempos de Construção', js('https://twscripts.dev/scripts/constructionTimes.js'), 'Visualização de edifícios'],
                ['Torre Simulator', js('https://twscripts.dev/scripts/watchtowerEvolved.js')],
                ['Treinar Paladinos', js('https://twdevtools.github.io/approved/scripts/training.js')],
            ],
        },
        {
            title: 'Configuração',
            icon: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900l2.100 2.100M17 17l2.100 2.100M4.900 19.100 7 17M17 7l2.100-2.100"/>',
            scripts: [
                ['Mostrar Pontos dos Edifícios', js('https://almis90.github.io/tw-scripts/building-points.js')],
                ['Notas Manager', js('https://twscripts.dev/scripts/ownNotesManager.js')],
                ['ADD/DEL Grupos', js('https://toxicdonut.dev:8080/js/Toxic_Donut_s_Group_Placer.js')],
                ['Adicionar Grupo Manual', js('https://shinko-to-kuma.com/scripts/groupImport.js')],
                ['Importar/Exportar Grupos Dinâmicos', js('https://twscripts.dev/scripts/importExportDynamicGroups.js')],
                ['Adicionar Notas pelo Relatório', js('https://dl.dropboxusercontent.com/s/mpir3x1wh36z2jn/scriptCriarNotaRelatorio.js?dl=0'), 'Relatório'],
                ['Excluir Notas', js('https://dl.dropboxusercontent.com/s/sp4bg1twxpug5iy/notesOverview_deleteByTribe.js')],
                ['Importar/Exportar Barra de Acesso', js('https://gistcdn.githack.com/filipemiguel97/2887acafce48632b649cae4f4b174419/raw/importExportQuickBar.js')],
                ['Gerenciador de Dados Salvos', js('https://twscripts.dev/scripts/localStorageManager.js')],
                ['Adicionar Amigos', js('https://twscripts.dev/scripts/friendRequest.js')],
                ['Renomeador de Aldeias', js('https://media.innogamescdn.com/com_DS_BR/Scripts/Aprovados/TsalkaponeVillageRenamer.js')],
                ['Renomeador GOD de Aldeias', renomeadorGod, 'Visualização de produção'],
                ['Contador de Tropas 1', js('https://twscripts.dev/scripts/countHomeTroops.js')],
                ['Contador de Tropas 2', js('https://twscripts.dev/scripts/troopsCounterFixed.js')],
                ['Contador de Tropas 3', js('https://dl.dropboxusercontent.com/s/75jut7q397e03e5/troop_counter.js')],
                ['Contador de Grupos', js('https://dl.dropboxusercontent.com/s/ry6d9uu2m0mcxsb/group%20counts.js')],
                ['Histórico de PPs', js('https://media.innogamescdn.com/com_DS_BR/Scripts/Aprovados/PPPurchaseHistoryScript.js')],
                ['Coletor de Coords (Perfil)', js('https://shinko-to-kuma.com/scripts/findNonAttackedVillages.js'), 'Perfil do jogador'],
                ['Coletor de Coords (Mapa)', js('https://media.innogames.com/com_DS_NL/scripts/Multicollor-Coordgrab_207233_f7gcp9yt.js'), 'Mapa'],
                ['Coletor de Coords Speed', coletorCoordsSpeed, 'Perfil do jogador'],
                ['Auto Coletor de Coords', js('https://dl.dropboxusercontent.com/s/9m6y4nwjs9luyoh/Tsalkapone.Map_scripts.js'), 'Mapa'],
                ['Informações Visuais', js('https://dl.dropboxusercontent.com/s/kcysj3qhgoc04cu/Tsalkapone.more_map_info.js'), 'Mapa'],
                ['Só Mostrar Bárbaras', js('https://twscripts.dev/scripts/mapBarbsOnly.js'), 'Mapa'],
                ['Filtrar Coordenadas', filtrarCoordenadas],
                ['Filtrar Relatórios', js('https://twscripts.dev/scripts/advancedReportFilters.js')],
                ['Filtrar Aldeias do Front', js('https://twscripts.dev/scripts/findFrontlineVillages.js')],
                ['Template de Tropas (GC)', js('https://twscripts.dev/scripts/troopTemplatesManager.js')],
            ],
        },
        {
            title: 'Ofensivos',
            icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>',
            scripts: [
                ['Calculadora de Ataques nas Bárbaras', js('https://twscripts.dev/scripts/lastTimeAttacked.js')],
                ['Calculadora de MS', calculadoraMs, 'Confirmar ataque'],
                ['Todos os Ataques Enviados', js('https://twscripts.dev/scripts/getIncsForPlayer.js'), 'Perfil do jogador'],
                ['Planejador de Ataques Individual', js('https://twscripts.dev/scripts/singleVillagePlanner.js')],
                ['Planejador de Ataques em Massa', js('https://twscripts.dev/scripts/massCommandTimer.js')],
                ['Planejador de Ataques em Massa 2', js('https://twscripts.dev/scripts/massAttackPlanner.js')],
                ['Planejador de Ataques', js('https://twdevtools.github.io/approved/scripts/planner.js')],
                ['Fake NT', js('https://twscripts.dev/scripts/evolvedFakeTrain.js'), 'Confirmar ataque'],
                ['Exibir Comandos', js('https://media.innogames.com/com_DS_NL/scripts/ConfirmEnhancer_206293.js'), 'Confirmar ataque'],
                ['Temporizador', js('https://twscripts.dev/scripts/commandTimer.js'), 'Confirmar ataque'],
                ['Quebrar Muralha', js('https://twscripts.dev/scripts/clearBarbarianWalls.js')],
                ['Barbs Finder', js('https://twscripts.dev/scripts/barbsFinder.js')],
                ['Bônus Finder', js('https://twscripts.dev/scripts/bonusFinderEvolved.js')],
                ['Bônus Finder 2', js('https://shinko-to-kuma.com/scripts/findBonus.js')],
                ['Player Farms Finder', js('https://twscripts.dev/scripts/playerFarmsFinder.js')],
                ['Calculadora de Lealdade', js('https://twscripts.dev/scripts/loyaltyCalculator.js')],
                ['Visão Geral de Comandos', js('https://twscripts.dev/scripts/commandsOverview.js'), 'Visualização de comandos'],
                ['Fake Script Dinâmico', js('https://shinko-to-kuma.com/scripts/fakeScript.js'), 'Praça de reunião'],
                ['Fake Finder com Horário', js('https://shinko-to-kuma.com/scripts/timedFake.js')],
                ['Preencher Tropas no Simulador', js('https://twscripts.dev/scripts/fillTroopsInSimulator.js'), 'Simulador'],
            ],
        },
        {
            title: 'Defensivos',
            icon: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/>',
            scripts: [
                ['Calculadora de Snip + Aflição', js('https://dl.dropboxusercontent.com/s/5f0ewzcwkh39pau/TESTE12.js')],
                ['Calculadora de Snip Individual', js('https://twscripts.dev/scripts/singleVillageSnipe.js')],
                ['Calculadora de Snip Coletivo', js('https://twscripts.dev/scripts/villagesInRange.js')],
                ['Calculadora de Snip e BT', js('https://media.innogamescdn.com/com_DS_BR/Scripts/Aprovados/TsalkaponeCalculatorCompilation.js')],
                ['Calculadora de BT', calculadoraBt],
                ['Renomear Comandos', renomearComandos, 'Visualização da aldeia ou ataques a chegar'],
                ['Detecção da Torre', js('https://www.dl.dropboxusercontent.com/s/w9gtfwq4d1obngj/watchtower.js?dl=0'), 'Ataques a chegar'],
                ['Cancel Snipe', js('https://twscripts.dev/scripts/cancelSnipe.js'), 'Comando em andamento'],
                ['Mass Snipe', js('https://twscripts.dev/scripts/massSnipe.js')],
                ['Remover Tropas de Apoio', js('https://twscripts.dev/scripts/supportCounterEvolved.js')],
                ['Apoio em Massa', js('https://dl.dropboxusercontent.com/s/idwa7mmpn6nxl3l/supportSender.js?dl=0', { heavyCav: 4 })],
                ['Simulador Defensor de Ataques', js('https://twscripts.dev/scripts/defenseHealthCheck.js')],
                ['Ver Todos os Ataques', js('https://dl.dropbox.com/s/flt8iokmg7pomow/IncomingOpSpotter.js')],
                ['Visão Geral de Ataques', js('https://twscripts.dev/scripts/incomingsOverview.js', { NOBLE_GAP: 100, FORMAT: '%unit% | %sent%' })],
                ['Devil DEF', js('https://media.innogames.com/com_DS_NL/scripts/Devils-Def-Pack_206163.js')],
            ],
        },
        {
            title: 'Recursos',
            icon: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12v6c0 1.700 3.600 3 8 3s8-1.300 8-3v-6"/>',
            scripts: [
                ['Coleta em Massa', js('https://shinko-to-kuma.com/scripts/massScavenge.js', { premiumBtnEnabled: false })],
                ['Desbloqueador de Coleta', js('https://twscripts.dev/scripts/massUnlockScav.js')],
                ['Visão Geral da Coleta', js('https://shinko-to-kuma.com/scripts/scavengingOverview.js')],
                ['Organizador de Recursos', js('https://www.minecraft.as/tw_scripts/outstanding_organizer.js')],
                ['Calcular Recursos para Nobre', js('https://twscripts.dev/scripts/nobleCalculator.js')],
                ['Enviar Recursos', js('https://shinko-to-kuma.com/scripts/res-senderV2.js')],
                ['Balanceador de Recursos Shinko', js('https://media.innogamescdn.com/com_DS_BR/Scripts/Aprovados/WarehouseBalancer.js', BALANCER)],
                ['Balanceador de Recursos GOD', js('https://dl.dropboxusercontent.com/s/bytvle86lj6230c/resBalancer.js?dl=0', BALANCER)],
                ['Eficiência do Farm', js('https://twscripts.dev/scripts/farmingEfficiencyCalculator.js'), 'Relatórios'],
                ['Mint Helper', js('https://twscripts.dev/scripts/mintHelper.js')],
                ['Mostrar Bandeiras Novas', js('https://shinko-to-kuma.com/scripts/flagFarmLog.js')],
                ['UP de Bandeiras em Massa', js('https://papajik.github.io/TW-Scripts/scripts/massFlagUpgrade.js')],
                ['Farm A/B/C', js('https://media.innogamescdn.com/com_DS_FR/Scripts/Pillage/fakeypress.js', { cookieName: 'fakeypress' }), 'Assistente de saque'],
                ['Farm GOD', js('https://higamy.github.io/TW/Scripts/Approved/FarmGodCopy.js'), 'Assistente de saque'],
            ],
        },
        {
            title: 'Tribo',
            icon: '<circle cx="8" cy="8" r="3.500"/><circle cx="17" cy="9" r="2.800"/><path d="M2 20c0-3.500 2.700-5.500 6-5.500s6 2 6 5.500M15 14.500c3 0 5.500 1.800 5.500 5"/>',
            scripts: [
                ['Aristocracia', js('https://shinko-to-kuma.com/scripts/overwatch.js')],
                ['Ver Ataques na Tribo', js('https://dl.dropboxusercontent.com/s/ikunxd5d59059b4/scriptMostrarAtaquesACaminho.js')],
                ['Ataques dos Membros', js('https://dl.dropboxusercontent.com/s/oy16zihcrmtul4k/tribeinc.js')],
                ['Evolução dos Membros', js('https://shinko-to-kuma.com/scripts/tribeStats.js')],
                ['Calcular Tropas da Tribo', js('https://shinko-to-kuma.com/scripts/tribeMembersTroopCalculator.js')],
                ['Análise de Tribos', js('https://twscripts.dev/scripts/tribeStatsTool.js')],
                ['Evolução no Ranking', js('https://twscripts.dev/scripts/rankingGraphs.js'), 'Classificação'],
                ['Convidar para a Tribo em Massa', js('https://twscripts.dev/scripts/inviteToTribe.js')],
                ['Gerar Lista de Membros', js('https://media.innogamescdn.com/com_DS_PL/skrypty/lista_mail.js')],
            ],
        },
        {
            title: 'Tribuna',
            icon: '<path d="M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.900z"/>',
            external: true,
            scripts: [
                ['Canal no YouTube', link('https://www.youtube.com/@tribunatribalwars')],
                ['Serviços do Tribuna', link('https://tribunatw.com/services.html')],
                ['Tutoriais', link('https://tribunatw.com/tutoriais.html')],
                ['Curso de Tribal Wars', link('https://tribunatw.com/curso.html')],
                ['Grupo no WhatsApp', link('https://chat.whatsapp.com/LJf55XqXUC6CgURf1dPBkM')],
                ['Discord', link('https://discord.gg/kwTUFCyFRA')],
                ['Multi PRO', link('https://www.multiprotribal.com/'), 'Parceiro'],
                ['Naga Store (PPs)', link('https://nagastore.gg/'), 'Parceiro'],
                ['Nexus TW', link('https://nexustw.com.br/'), 'Parceiro'],
                ['Chronos', link('https://chronostribal.com'), 'Parceiro'],
            ],
        },
    ];

    const ENTRIES = CATEGORIES.flatMap(cat => cat.scripts.map(([name, action, where]) => ({
        name, action, where, cat, key: plain(`${name} ${where || ''} ${cat.title}`),
    })));
    const byName = name => ENTRIES.find(entry => entry.name === name);

    /* ---------- Visual ---------- */

    const svg = (d, size = 15) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const ICON = {
        close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
        back: svg('<path d="m15 18-6-6 6-6"/>'),
        search: svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.300-4.300"/>'),
        sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/>'),
        moon: svg('<path d="M21 12.800A9 9 0 1 1 11.200 3a7 7 0 0 0 9.800 9.800Z"/>'),
        star: svg('<path d="M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.900z"/>', 14),
        out: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', 13),
    };
    const LOGO = 'https://raw.githack.com/glivio21/tribuna-scripts/main/logo-tribuna.png';
    const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

    $(`<style id="${ID}-style">
        #${ID} {
            --bg: #0d0e11; --surface: #15171c; --hover: #1c1f26; --line: #262930; --line-hi: #3a3e47;
            --text: #d4d7dd; --muted: #7b828e; --accent: #c0392b; --gold: #e0b341; --shadow: rgba(0, 0, 0, .55);
            position: fixed; top: 100px; left: 100px; z-index: 99999; width: 380px; max-width: calc(100vw - 16px); max-height: 85vh;
            display: flex; flex-direction: column;
            background: var(--bg); color: var(--text); border: 1px solid var(--line); border-radius: 10px;
            box-shadow: 0 18px 40px var(--shadow);
            font: 12px/1.4 ${FONT}; text-align: left;
        }
        #${ID}[data-theme=light] {
            --bg: #f7f7f8; --surface: #ffffff; --hover: #eef0f3; --line: #dcdfe4; --line-hi: #c3c8d0;
            --text: #1d2027; --muted: #6b7280; --gold: #b8860b; --shadow: rgba(0, 0, 0, .18);
        }
        #${ID} * { box-sizing: border-box; margin: 0; }
        #${ID} svg { display: block; flex: none; }
        #${ID} button { font: inherit; color: inherit; }
        #${ID} .tb-head {
            display: flex; align-items: center; gap: 10px;
            padding: 10px 12px; border-bottom: 1px solid var(--line); cursor: move; user-select: none;
        }
        #${ID} .tb-logo { width: 38px; height: 38px; margin: -4px 0; object-fit: contain; flex: none; }
        #${ID} .tb-heading { flex: 1; min-width: 0; }
        #${ID} .tb-title { font-size: 13px; font-weight: 600; letter-spacing: .02em; }
        #${ID} .tb-sub { color: var(--muted); font-size: 11px; }
        #${ID} .tb-icon {
            width: 26px; height: 26px; display: grid; place-items: center; flex: none;
            background: none; border: 0; border-radius: 5px; color: var(--muted); cursor: pointer;
        }
        #${ID} .tb-icon:hover { color: var(--text); background: var(--surface); }
        #${ID} .tb-search { position: relative; padding: 10px 12px 0; }
        #${ID} .tb-search svg { position: absolute; left: 22px; top: 50%; margin-top: 5px; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
        #${ID} .tb-search input {
            width: 100%; height: 32px; padding: 0 10px 0 32px;
            background: var(--surface); color: var(--text); border: 1px solid var(--line); border-radius: 6px; outline: none;
            font: inherit;
        }
        #${ID} .tb-search input::placeholder { color: var(--muted); }
        #${ID} .tb-search input:focus { border-color: var(--accent); }
        #${ID} .tb-nav { display: flex; align-items: center; gap: 8px; padding: 10px 12px 0; }
        #${ID} .tb-nav-title { font-weight: 600; }
        #${ID} .tb-body { flex: 1; min-height: 0; overflow: auto; padding: 10px 12px 12px; }
        #${ID} .tb-body::-webkit-scrollbar { width: 8px; }
        #${ID} .tb-body::-webkit-scrollbar-thumb { background: var(--line-hi); border-radius: 4px; }
        #${ID} .tb-label { margin: 2px 0 6px; color: var(--muted); font-size: 10.500px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
        #${ID} .tb-list + .tb-label, #${ID} .tb-grid + .tb-label { margin-top: 12px; }
        #${ID} .tb-list + .tb-grid { margin-top: 12px; }
        #${ID} .tb-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
        #${ID} .tb-card {
            display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px 10px;
            background: var(--surface); border: 1px solid var(--line); border-radius: 8px; cursor: pointer;
        }
        #${ID} .tb-card:hover { border-color: var(--accent); background: var(--hover); }
        #${ID} .tb-card svg { color: var(--accent); }
        #${ID} .tb-card img { width: 34px; height: 34px; margin: -4px 0; object-fit: contain; }
        #${ID} .tb-card-title { font-weight: 600; text-align: center; }
        #${ID} .tb-card-count { color: var(--muted); font-size: 11px; }
        #${ID} .tb-list { display: flex; flex-direction: column; gap: 4px; }
        #${ID} .tb-row { display: flex; align-items: stretch; background: var(--surface); border: 1px solid var(--line); border-radius: 6px; }
        #${ID} .tb-row:hover { border-color: var(--line-hi); background: var(--hover); }
        #${ID} .tb-item {
            flex: 1; min-width: 0; display: flex; align-items: center; gap: 9px; padding: 7px 4px 7px 10px;
            background: none; border: 0; cursor: pointer; text-align: left;
        }
        #${ID} .tb-item > svg { color: var(--accent); }
        #${ID} .tb-item-text { flex: 1; min-width: 0; }
        #${ID} .tb-item-name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #${ID} .tb-item-where { display: block; color: var(--muted); font-size: 10.500px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #${ID} .tb-item-cat { color: var(--muted); font-size: 11px; white-space: nowrap; }
        #${ID} .tb-fav { width: 30px; display: grid; place-items: center; background: none; border: 0; color: var(--line-hi); cursor: pointer; }
        #${ID} .tb-fav:hover { color: var(--gold); }
        #${ID} .tb-fav.is-on { color: var(--gold); }
        #${ID} .tb-fav.is-on svg { fill: currentColor; }
        #${ID} .tb-row.is-loading { opacity: .55; pointer-events: none; }
        #${ID} .tb-row.is-loading .tb-item > svg { animation: ${ID}-spin .8s linear infinite; }
        @keyframes ${ID}-spin { to { transform: rotate(360deg); } }
        #${ID} .tb-empty { padding: 24px 0; color: var(--muted); text-align: center; }
        #${ID} .tb-foot {
            display: flex; justify-content: space-between; gap: 8px; padding: 7px 12px;
            border-top: 1px solid var(--line); color: var(--muted); font-size: 10.500px;
        }
        #${ID} .tb-foot a { color: var(--muted); text-decoration: none; }
        #${ID} .tb-foot a:hover { color: var(--text); }
    </style>`).appendTo('head');

    const $menu = $(`<div id="${ID}">
        <div class="tb-head">
            <img class="tb-logo" src="${LOGO}" alt="">
            <div class="tb-heading">
                <div class="tb-title">Tribuna Scripts</div>
                <div class="tb-sub">${ENTRIES.filter(entry => !entry.cat.external).length} scripts · versão ${VERSION}</div>
            </div>
            <button class="tb-icon tb-theme"></button>
            <button class="tb-icon tb-close" title="Fechar (Esc)">${ICON.close}</button>
        </div>
        <div class="tb-search">
            ${ICON.search}
            <input type="text" placeholder="Buscar script (Enter abre o primeiro)" autocomplete="off">
        </div>
        <div class="tb-nav">
            <button class="tb-icon tb-back" title="Voltar">${ICON.back}</button>
            <span class="tb-nav-title"></span>
        </div>
        <div class="tb-body"></div>
        <div class="tb-foot"><span>Tribuna Tribal Wars</span><a href="https://tribunatw.com" target="_blank" rel="noopener">tribunatw.com</a></div>
    </div>`).appendTo('body');

    const $body = $menu.find('.tb-body');
    const $nav = $menu.find('.tb-nav');
    const $search = $menu.find('.tb-search input');
    const $theme = $menu.find('.tb-theme');
    $menu.find('.tb-logo').on('error', e => $(e.target).hide());

    /* ---------- Estado ---------- */

    let current = null;
    const names = key => {
        const saved = store.get(key, []);
        return Array.isArray(saved) ? saved.filter(byName) : [];
    };
    let favs = names(KEY.favs);
    let recent = names(KEY.recent);

    const close = () => $(`#${ID}, #${ID}-style`).remove();

    const setTheme = theme => {
        $menu.attr('data-theme', theme);
        $theme.html(theme === 'dark' ? ICON.sun : ICON.moon).attr('title', theme === 'dark' ? 'Tema claro' : 'Tema escuro');
        store.set(KEY.theme, theme);
    };

    const run = (entry, $row) => {
        recent = [entry.name, ...recent.filter(name => name !== entry.name)].slice(0, MAX_RECENT);
        store.set(KEY.recent, recent);
        try {
            const result = entry.action();
            if (result && typeof result.always === 'function') {
                $row.addClass('is-loading');
                result.always(() => $row.removeClass('is-loading'));
            } else if (result && typeof result.finally === 'function') {
                $row.addClass('is-loading');
                result.finally(() => $row.removeClass('is-loading'));
            }
        } catch (err) {
            fail(`Erro ao executar o script: ${err.message}`);
        }
    };

    const toggleFav = name => {
        favs = favs.includes(name) ? favs.filter(fav => fav !== name) : [...favs, name];
        store.set(KEY.favs, favs);
        render(true);
    };

    /* ---------- Renderização ---------- */

    const row = (entry, showCat) => {
        const isFav = favs.includes(entry.name);
        const $text = $('<span class="tb-item-text">').append($('<span class="tb-item-name">').text(entry.name).attr('title', entry.name));
        if (entry.where) $text.append($('<span class="tb-item-where">').text(entry.where));
        const $row = $('<div class="tb-row">');
        const $item = $('<button class="tb-item">')
            .append(entry.cat.external ? ICON.out : svg(entry.cat.icon, 14), $text)
            .append(showCat ? $('<span class="tb-item-cat">').text(entry.cat.title) : null)
            .on('click', () => run(entry, $row));
        const $fav = $('<button class="tb-fav">').html(ICON.star).toggleClass('is-on', isFav)
            .attr('title', isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos')
            .on('click', () => toggleFav(entry.name));
        return $row.append($item, $fav);
    };

    const list = (entries, showCat) => $('<div class="tb-list">').append(entries.map(entry => row(entry, showCat)));
    const label = text => $('<div class="tb-label">').text(text);

    const grid = () => $('<div class="tb-grid">').append(CATEGORIES.map(cat => $('<div class="tb-card">')
        .append(cat.external ? $('<img alt="">').attr('src', LOGO) : svg(cat.icon, 26), $('<span class="tb-card-title">').text(cat.title),
            $('<span class="tb-card-count">').text(`${cat.scripts.length} ${cat.external ? 'links' : 'scripts'}`))
        .on('click', () => open(cat))));

    const render = keepScroll => {
        const query = plain($.trim($search.val()));
        const scroll = $body.scrollTop();
        $nav.toggle(!!current && !query);
        $body.empty();

        if (query) {
            const words = query.split(/\s+/);
            const found = ENTRIES.filter(entry => words.every(word => entry.key.includes(word)));
            $body.append(found.length ? list(found, true) : '<div class="tb-empty">Nenhum script encontrado</div>');
        } else if (current) {
            $body.append(list(ENTRIES.filter(entry => entry.cat === current)));
        } else {
            if (favs.length) $body.append(label('Favoritos'), list(favs.map(byName), true));
            const others = recent.filter(name => !favs.includes(name));
            if (others.length) $body.append(label('Usados recentemente'), list(others.map(byName), true));
            if (favs.length || others.length) $body.append(label('Categorias'));
            $body.append(grid());
        }
        $body.scrollTop(keepScroll ? scroll : 0);
    };

    const open = cat => {
        current = cat;
        $nav.find('.tb-nav-title').text(cat ? cat.title : '');
        render();
    };

    /* ---------- Eventos ---------- */

    $menu.on('click', '.tb-close', close);
    $menu.on('click', '.tb-back', () => open(null));
    $theme.on('click', () => setTheme($menu.attr('data-theme') === 'dark' ? 'light' : 'dark'));
    $search.on('input', () => render());
    $menu.on('keydown', e => {
        if (e.key === 'Enter' && e.target === $search[0]) {
            $body.find('.tb-item').first().trigger('click');
        } else if (e.key === 'Escape') {
            e.stopPropagation();
            if ($search.val()) { $search.val(''); render(); }
            else if (current) open(null);
            else close();
        }
    });

    if ($.fn.draggable) {
        $menu.draggable({
            handle: '.tb-head',
            cancel: 'button',
            containment: 'window',
            stop: (_, ui) => store.set(KEY.pos, { left: ui.position.left, top: ui.position.top }),
        });
    }

    // Recupera a posição salva sem deixar o painel fora da tela.
    const pos = store.get(KEY.pos, null);
    if (pos && typeof pos === 'object') {
        const left = Math.min(Math.max(parseInt(pos.left, 10) || 0, 0), Math.max(0, innerWidth - $menu.outerWidth()));
        const top = Math.min(Math.max(parseInt(pos.top, 10) || 0, 0), Math.max(0, innerHeight - 60));
        $menu.css({ left, top });
    }

    setTheme(store.get(KEY.theme, 'dark') === 'light' ? 'light' : 'dark');
    open(null);
    $search.trigger('focus');
})();
