# JOTS | Loja, relatórios e vendedores externos

[Baixar o projeto completo em ZIP](https://github.com/jotsoficial/JOTS-Loja/archive/refs/heads/main.zip) · [Guia da loja](LEIA-ME-LOJA.md) · [Integração e permissões](INTEGRACAO.md)

## Rodar no computador

Extraia o ZIP em uma pasta nova e abra o terminal na pasta que contém `package.json`. Use Node.js 22 ou 24 com npm e acesso à internet. Execute um comando por vez.

```sh
npm i
npm run dev
```

Abra o endereço indicado pelo terminal, normalmente [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Deixe o terminal aberto. No Windows, se o PowerShell bloquear o npm, use o Prompt de Comando. Para encerrar, use Ctrl+C.

Para testar sem login, deixe as variáveis do Supabase vazias. Use apenas dados fictícios. Os atalhos de treino funcionam só no servidor de desenvolvimento local.

| Acesso na tela inicial | O que testar |
| --- | --- |
| Produtos | Cadastro por fotos, duplicidade, foto dupla, catálogo e etiqueta de teste |
| PDV · Bipagem | Digite 100000004 em Buscar armação ou use a etiqueta de teste. O caixa fica fechado. |
| Relatórios | Painel de 30 dias com vendas fictícias, ranking, estoque e exportação. Esses exemplos são independentes do PDV e do Wally. |
| [Wally · Vendedor externo](http://127.0.0.1:8080/teste-externo) | Venda manual, clientes, visitas, resumo para WhatsApp, metas e prêmios |
| [Gestão de vendedores](http://127.0.0.1:8080/teste-gestao) | Totais, vendas, visitas, cadastros e evolução por dia e por vendedor |

As duas telas de vendas externas abrem em novas abas. Se a porta mudar, use os atalhos da tela inicial. O comando `npm run dev:externos` abre diretamente a gestão.

## Conferência em duas abas

1. No mesmo navegador e na mesma porta, abra a tela do vendedor e a de gestão. Use somente dados fictícios.
2. Em Nova venda, selecione Ótica Central, adicione 3 Basic e 3 Premium, escolha Pix e confirme. O resultado esperado é R$ 279,00 e 6 armações. Aguarde a sincronização antes de fechar a aba.
3. Em Gestão, toque em Atualizar ou aguarde até 10 segundos. Confira o dia, o vendedor, o cliente, a quantidade e o pagamento. Abra Ver itens. Em uma base vazia, faltam 294 armações para o primeiro prêmio.
4. Selecione outra data no gráfico ou no Histórico diário do mês. Confira os filtros e as abas Vendas, Visitas e Cadastros.
5. Use Ver exemplo com 2 vendedores para comparar dois perfis fictícios. Voltar ao teste restaura a leitura dos lançamentos locais. Os valores do exemplo não entram nas vendas.
6. O modo local guarda dados no navegador. Para testar entre dispositivos use o banco de homologação e duas contas autorizadas.

## Onde integrar

A raiz já contém os módulos. Compare a versão atual com a do sistema oficial antes de mesclar. O login, as permissões e a comunicação entre aparelhos exigem um Supabase de homologação compatível. Siga [INTEGRACAO.md](INTEGRACAO.md). Os pedidos do piloto ficam separados do caixa e do estoque da loja.

- [Código dos relatórios](src/relatoriosJ) e [ZIP do módulo](JOTS-Relatorios-Paulo.zip). Para rodar o sistema, baixe o projeto completo no topo desta página.
- [Interface do Wally e da gestão](public/vendedor-externo), [acesso do vendedor](src/components/VendedorExterno.tsx) e [acesso administrativo](src/pages/VendedoresExternos.tsx). Parte da interface anterior do vendedor foi entregue em JavaScript já compilado.
- [Apoio técnico](apoio) inclui a impressão Elgin, o estudo de IA local e referências de banco. [Fontes anteriores da mala e dos boletos](apoio/referencia/mala) estão separadas para consulta. Não sobreponha esses arquivos à loja.

## Verificações

```sh
npm run test:externos
npm run test:local
npm run check
npm run build
```

A compilação para login usa VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY de homologação. O arquivo .env.test contém apenas valores fictícios para testes automatizados. Não inclua chaves administrativas no cliente. A pasta public/leitor é gerada automaticamente pelos scripts de desenvolvimento e compilação.
