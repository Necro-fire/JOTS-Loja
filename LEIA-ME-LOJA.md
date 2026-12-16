# JOTS • Produtos e PDV da loja

O projeto inclui o cadastro por fotos, a montagem da foto dupla, etiquetas, catálogo e o PDV com leitura de códigos. É possível testar Produtos e PDV em um computador sem conectar a loja.

[Baixar o projeto em ZIP](https://github.com/jotsoficial/JOTS-Loja/archive/refs/heads/main.zip) · [Ver o que mudou](COMPARACAO.md)

Extraia o ZIP em uma pasta nova ou clone o repositório pelo terminal.

```sh
git clone https://github.com/jotsoficial/JOTS-Loja.git
cd JOTS-Loja
```

Abra a pasta que contém este README e o package.json no VS Code. Mantenha o ambiente de produção separado.

## Rodar no computador

Use Node.js 22 ou 24 e npm. No terminal da pasta, execute os comandos abaixo, um de cada vez.

```sh
npm ci
npm run dev
```

Abra [http://127.0.0.1:8080/](http://127.0.0.1:8080/) ou a porta que aparecer no terminal. Encerre com Ctrl+C. Se o PowerShell bloquear npm.ps1, use o Prompt de Comando ou os comandos `npm.cmd ci` e `npm.cmd run dev`.

A instalação baixa dependências. O comando de desenvolvimento prepara o leitor de códigos e o OCR em public/leitor. Deixe as variáveis de conexão vazias durante o primeiro teste. Nenhum SQL precisa ser executado.

## Conferir as duas telas

1. Em **Produtos**, clique em **Cadastrar por foto**. Para testar duplicidade, use BR7760 e C4. Há também uma peça C2 do mesmo modelo.
2. Para uma ficha nova, escolha fotos diferentes da haste, da frente e da lateral. A lente ajuda a confirmar o modelo. Revise a leitura, a cor, as medidas, a linha, o tipo, o NCM e a quantidade. Confirme os dados e escolha **Cadastrar na matriz sem imprimir**. O sistema monta a foto dupla. Confira a peça em Produtos e use **Catálogo PDF**.
3. Em **PDV · Bipagem**, selecione **Buscar armação** e digite ou bipe `100000004`. É a BR7760 C4 de demonstração. Confira a sacola e o limite de duas unidades. O código da peça que você cadastrar também fica disponível.
4. Para testar o leitor sem impressora, abra **Ver e baixar etiqueta de teste**, escolha a peça e baixe o PNG. No PDV, clique no ícone da câmera e depois em **Foto**. Selecione o PNG, confira modelo e cor e clique em **Adicionar**. A leitura ao vivo requer permissão e câmera disponível.

As páginas e o leitor são os mesmos da aplicação. No modo local, produtos, fotos, fila e estoque ficam em memória e voltam ao estado inicial ao recarregar. O caixa fica fechado. Não existe comunicação com outro aparelho, persistência de vendas ou conexão com a loja nesse modo. Para evitar impressões e compartilhamentos manuais, use apenas os passos acima e imagens de teste.

## Onde conferir o código

| Área | Arquivos de entrada |
| --- | --- |
| Produtos e painel de cadastro | src/pages/Produtos.tsx, src/components/PainelFiliais.tsx |
| Ficha, câmera e conferência | src/Cadastro.tsx, src/CameraJ.tsx, src/lib/cadastroFoto.ts, src/lib/conferencia.ts |
| Foto dupla, gravação e catálogo | src/lib/vitrine.ts, src/lib/cadastrarFoto.ts, src/lib/inserirProduto.ts, src/lib/catalogoPdf.ts |
| Etiqueta e fila da matriz | src/lib/etiquetaJ.ts, src/components/EtiquetasMatriz.tsx |
| Bipagem e seleção por toque | src/pages/PDV.tsx, src/components/pdv/Leitor.tsx, src/components/pdv/ProdutoTouch.tsx, src/lib/optica.ts, src/lib/leitura.ts |
| Cadastro da equipe e permissões | src/components/EquipeMatriz.tsx, src/components/ProtectedRoute.tsx, src/lib/piloto.ts |
| Ambiente de teste | vite.config.ts, src/main.tsx, src/Local.tsx, src/dadosLocais.ts, src/lib/pdvSession.ts |

O arquivo COMPARACAO.md identifica os arquivos de código que mudaram em relação à base. A tela de PDV e o leitor já estavam nessa base. Os adaptadores locais permitem conferir Produtos e PDV sem autenticação no servidor da empresa. Para integração, preserve a autenticação e as permissões reais.

## Homologação com login

Copie .env.example para .env.local e preencha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY de um ambiente de homologação compatível. Use somente a chave pública do cliente. Reinicie o Vite e entre com uma conta de teste autorizada. Os demais módulos exigem banco configurado, Storage, permissões e a função auth-api. Para voltar ao teste local, retire as duas variáveis e reinicie o servidor.

- VITE_JOTS_PILOTO=matriz-adm habilita o painel para o administrador com permissão de cadastro. VITE_JOTS_EQUIPE=1 permite o perfil restrito da matriz. VITE_JOTS_RELATORIOS=adm habilita relatórios da loja.
- VITE_JOTS_RPC_MATRIZ=1 usa as funções da matriz sem o parâmetro _filial. Para o banco multifilial que aceita _filial, use 0. Confira o contrato do banco de teste primeiro.
- Esta entrega contém o código do aplicativo, a função de autenticação e os scripts de referência do cadastro em apoio/sql. A pasta supabase/migrations reúne as 75 migrações da base para referência em um banco descartável. Foram excluídas duas rotinas antigas de exclusão de usuários e limpeza de dados, além de permissões obsoletas. Compare com o histórico do seu ambiente antes de qualquer integração. Não execute o histórico inteiro em uma loja existente. Não há dados de clientes ou chaves da loja. Os scripts 01 e 09 pressupõem uma base compatível, alteram funções e permissões e não são executados pelo npm. Não reaplique etapas que já existam.
- O material da Elgin em apoio/elgin é uma referência em texto. Verifique o destino, a estação e a impressora antes de usá-lo. A pasta apoio/ia-experimental é opcional.

## Verificação

Use `npm run check` para TypeScript e `npm run test:local` para os testes. O arquivo .env.test só contém valores fictícios. Use `npm run build` com as variáveis de homologação configuradas para compilar o aplicativo conectado. O ambiente local de demonstração fica fora do build de produção.
