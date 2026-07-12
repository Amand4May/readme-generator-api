# README IA Generator API | Geração de Documentação Automática com RAG

O README IA Generator é uma API REST desenvolvida em Node.js focada na documentação automatizada de projetos de software. O grande diferencial da aplicação é a utilização da arquitetura **RAG (Retrieval-Augmented Generation)**. O sistema recebe o upload de um projeto compactado (ZIP), descompacta, processa e extrai o contexto dos arquivos-fonte (normalizando e tokenizando os dados). Esse contexto limpo é então enviado a um modelo de Inteligência Artificial para gerar um `README.md` altamente preciso e fiel à arquitetura real do código.

## Equipe e Desenvolvedores
* [@Amand4May](https://github.com/Amand4May)

## Tecnologias Principais
* **Node.js** & **Express.js** (Servidor e rotas da API)
* **Inteligência Artificial** (Integração com LLMs via Groq / Google Generative AI)
* **Arquitetura RAG** (Recuperação de contexto estruturado a partir de código-fonte)

### Bibliotecas e Ferramentas
* `@google/generative-ai` (SDK para comunicação com modelos de IA)
* `multer` (Gerenciamento de uploads de arquivos via multipart/form-data)
* `adm-zip` (Descompactação e leitura do projeto recebido)
* `cors` & `dotenv` (Segurança e variáveis de ambiente)
* Utilitários nativos: `path`, scripts próprios de normalização e tokenização.

## Funcionalidades
* **Upload e Descompactação:** Recebimento e processamento em memória/disco de repositórios inteiros em formato ZIP.
* **Pipeline RAG Completa:**
  * **Extração:** Leitura estruturada da árvore de arquivos.
  * **Limpeza:** Remoção de ruídos e normalização do texto.
  * **Tokenização:** Preparação do contexto para respeitar as janelas de contexto do LLM.
* **Geração Factual:** Criação de documentação baseada estritamente na lógica e arquivos lidos do projeto original, evitando alucinações.

## Estrutura do Projeto
```text
readme-generator-api-feat-rag/
├── package.json
├── server.js            # Ponto de entrada e configuração do Express
├── upload.js            # Lógica de recebimento com Multer
├── utils/
│   ├── normalize-text.js # Limpeza e preparação de strings
│   ├── tokenize.js       # Contagem/Quebra de tokens para o LLM
│   └── ...
└── ...
```

## Instalação e Execução
1. Clone o repositório:
```bash
git clone [https://github.com/Amand4May/readme-generator-api-feat-rag.git](https://github.com/Amand4May/readme-generator-api-feat-rag.git)
```
2. Entre na pasta raiz do projeto:
```bash
cd readme-generator-api-feat-rag
```
3. Instale as dependências essenciais:
```bash
npm install
```
4. Inicie o servidor:
```bash
node server.js
```

## Variáveis de Ambiente
Crie um arquivo `.env` na raiz do projeto e configure as seguintes chaves de integração:
* `GROQ_API_KEY` (Sua chave secreta de acesso à API da Groq)

---
© 2026 README IA Generator. Todos os direitos reservados.
