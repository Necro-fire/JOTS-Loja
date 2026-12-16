# Integração para revisão do Paulo

## Escopo

Mantenha a entrada do Use Jots por CPF e senha. O funcionário ativo com a permissão vendedor_externo.acessar vai direto para vendas externas. A administração continua entrando no painel atual e encontra Gestão → Vendedores externos no menu lateral, inclusive pelo botão de menu do celular. O caixa e as outras telas de loja mantêm o fluxo anterior. A matriz é Duas Nações, em São Luís. A filial é Teresina. A Rua das Flores está fechada. Não apagar o histórico.

## Arquivos

- Compare src/components/ProtectedRoute.tsx, src/App.tsx e src/components/AppSidebar.tsx com a versão oficial. O acesso de administrador tem precedência sobre permissões genéricas.
- Copie src/components/VendedorExterno.tsx, src/pages/VendedoresExternos.tsx e public/vendedor-externo/ preservando os caminhos. O módulo usa quadros do mesmo domínio. Os arquivos antigos de interface do vendedor em assets são JavaScript já compilado. A ponte, os indicadores e a aba administrativa estão em código legível. Mantenha as bibliotecas e os avisos de licença.
- Para testes locais, confira src/main.tsx, src/ExternoLocal.tsx, package.json, scripts/teste-gestao.mjs, src/test/externo.test.tsx e src/test/gestaoExterna.test.tsx.
- LEIA-ME-LOJA.md e COMPARACAO.md documentam a base anterior. A versão atual já inclui o piloto de vendedores externos.

## Banco e acesso em homologação

1. Parta de uma cópia isolada e atualizada do banco do Use Jots. Confira a existência de auth-api, get_user_permissions, has_permission, has_role, funcionarios_auth, permissions, roles, role_permissions e user_roles. A função de autenticação da base está em supabase/functions/auth-api. Preserve as configurações já vigentes no servidor.
2. Confira o histórico do banco alvo. Apenas duas migrações novas são relativas a esta entrega. Em um ambiente compatível onde ainda não existam, revise e aplique na ordem abaixo. Não reaplique o histórico inteiro nem os scripts de apoio sobre um banco existente.
   - supabase/migrations/20261216160000_vendedor_externo_piloto.sql
   - supabase/migrations/20261216170000_desempenho_vendedores_externos.sql
3. Em .env.local use as duas variáveis públicas do ambiente de teste. Preserve as opções de matriz e multifilial do ambiente alvo. Reinicie o servidor. Não exponha o esquema externo_piloto na API.
4. Em Cargos, crie um cargo específico para os vendedores externos. Marque somente a permissão Vendedor externo. Vincule esse cargo ao funcionário de teste ativo em Funcionários, com a filial correta e um perfil existente. Não edite o cargo compartilhado das lojas. Nenhuma migração atribui cargos a funcionários.
5. Entre com o CPF do vendedor de teste. Em outro navegador entre com uma conta administrativa e abra /vendedores-externos. Confira uma venda, o total do dia e as metas. Repita com outro vendedor. Teste uma conta sem a permissão e uma que a perdeu. Teste também o PDV atual com uma conta da loja.

## Dados e cálculos

- A função vendedor_externo_piloto usa a identidade da sessão e verifica funcionário ativo e permissão a cada sincronização. Os registros são separados pelo usuário. O identificador do pedido evita reenvio duplicado por vendedor.
- A função desempenho_vendedores_externos é de leitura e exige o cargo admin no banco. A consulta recebe o primeiro dia do mês. Ela inclui vendedores com permissão e o histórico de titulares que venderam no período, mesmo após a retirada do cargo. Não recebe CPF, senha, foto ou GPS na projeção do painel.
- A gestão atualiza em primeiro plano a cada 10 segundos. Pedidos ainda no telefone só aparecem após a sincronização. O dia da venda e da visita usa o horário de São Luís. O cadastro usa o momento em que chega ao banco. A média considera dias com venda ou visita. O valor médio por pedido divide o total pelos pedidos.
- A meta conta armações pagas. O prêmio mensal usa só a maior faixa atingida por vendedor. 300, 350, 400, 450 e 500 peças correspondem a R$ 50, R$ 100, R$ 150, R$ 250 e R$ 350. Os valores são indicativos e não geram folha de pagamento.

## Antes da produção

O piloto mantém os pedidos em externo_piloto.registros, separado das vendas fiscais, caixa e estoque. Não há cobrança, alteração do estoque real ou pagamento de prêmios. A aba é de consulta. Visitas novas ficam pendentes. Os dados completos da ficha e a prova de localização ficam locais. No servidor do piloto a ficha guarda apenas nome, cidade e estado, sem atualização de versões da ficha. O envio de resumo ao WhatsApp exige confirmação manual no aparelho.

Para o corte oficial, alinhar com a gestão a aprovação das visitas, a correção ou reversão de pedidos e o destino dos lançamentos no sistema central. Remover as fichas fictícias e o histórico de demonstração do módulo do vendedor, ligar a carteira de clientes autorizada, validar valores e condições no servidor pelo catálogo oficial e revisar as políticas de dados e as permissões já existentes nas tabelas da loja. Conferir autenticação real, expiração da sessão, rede intermitente e uso em dois celulares. Não liberar a bipagem do vendedor antes da transferência de estoque para a mala. Fazer a implantação por funcionário após homologação. Em caso de recuo, retirar a permissão do cargo externo e restaurar a versão anterior do aplicativo, preservando os registros.
