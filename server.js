const express = require('express')
const cors = require('cors')
const multer = require('multer')
const AdmZip = require('adm-zip')
const path = require('path')
require('dotenv').config()
const { OpenAI } = require('openai')

const app = express()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024,
  },
})

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  })
)
app.use(express.json({ limit: '2mb' }))

const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
})

const TEXT_EXTENSIONS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs',
  '.json', '.md', '.txt', '.css', '.scss', '.sass', '.less',
  '.html', '.htm', '.xml', '.yml', '.yaml', '.env', '.ini', '.cfg', '.conf',
  '.py', '.java', '.kt', '.go', '.rs', '.php', '.rb', '.swift', '.cs',
  '.c', '.cc', '.cpp', '.h', '.hpp', '.sh', '.bash', '.zsh', '.sql',
  '.prisma', '.graphql', '.gql', '.toml', '.lock', '.vue', '.svelte', '.astro',
])

const TEXT_NAMES = new Set(['dockerfile', 'makefile', 'license', 'readme'])

function normalizeText(value) {
  return value
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[\t ]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function isTextFile(filePath) {
  const normalizedPath = filePath.toLowerCase().replace(/\\/g, '/')
  const baseName = path.posix.basename(normalizedPath)
  const extension = path.posix.extname(normalizedPath)

  if (normalizedPath.includes('/node_modules/') || normalizedPath.startsWith('node_modules/')) {
    return false
  }

  if (normalizedPath.includes('/dist/') || normalizedPath.includes('/build/') || normalizedPath.includes('/.git/')) {
    return false
  }

  return TEXT_NAMES.has(baseName) || TEXT_EXTENSIONS.has(extension) || baseName.startsWith('.env')
}

function chunkText(text, chunkSize = 1400, overlap = 180) {
  if (text.length <= chunkSize) {
    return [text]
  }

  const chunks = []
  let start = 0

  while (start < text.length) {
    const end = Math.min(text.length, start + chunkSize)
    chunks.push(text.slice(start, end))

    if (end === text.length) {
      break
    }

    start = end - overlap
  }

  return chunks
}

function normalizeForSearch(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function tokenize(value) {
  return normalizeForSearch(value)
    .replace(/[^a-z0-9./_-]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1)
}

function extractZipContext(zipBuffer) {
  const zip = new AdmZip(zipBuffer)
  const entries = zip.getEntries().filter((entry) => !entry.isDirectory)
  const files = []

  for (const entry of entries) {
    if (files.length >= 80) {
      break
    }

    const entryPath = entry.entryName.replace(/\\/g, '/')

    if (!isTextFile(entryPath)) {
      continue
    }

    const rawContent = entry.getData().toString('utf8')

    if (!rawContent || rawContent.includes('\u0000')) {
      continue
    }

    const content = normalizeText(rawContent)

    if (!content) {
      continue
    }

    files.push({
      path: entryPath,
      content: content.slice(0, 12000),
    })
  }

  return files
}

function buildChunks(files) {
  return files.flatMap((file) =>
    chunkText(file.content).map((chunk, index) => ({
      path: file.path,
      chunkIndex: index,
      content: chunk,
    }))
  )
}

function scoreChunk(queryTokens, chunk) {
  const searchableText = `${chunk.path} ${chunk.content}`
  const chunkTokens = new Set(tokenize(searchableText))
  const normalizedContent = normalizeForSearch(searchableText)

  let score = 0

  for (const token of queryTokens) {
    if (chunkTokens.has(token)) {
      score += 2
    }

    if (normalizedContent.includes(token)) {
      score += 1
    }
  }

  if (chunk.path.toLowerCase().includes('readme')) {
    score += 2
  }

  if (chunk.path.toLowerCase().includes('package.json')) {
    score += 2
  }

  return score
}

function selectRelevantChunks(files, query, limit = 8) {
  const queryTokens = tokenize(query)

  return buildChunks(files)
    .map((chunk) => ({
      ...chunk,
      score: scoreChunk(queryTokens, chunk),
    }))
    .sort((left, right) => right.score - left.score)
    .filter((chunk) => chunk.score > 0)
    .slice(0, limit)
}

function summarizeProjectFiles(files) {
  return files
    .map((file) => file.path)
    .slice(0, 40)
    .map((filePath) => `- ${filePath}`)
    .join('\n')
}

function buildPrompt({ nome, descricao, tecnologias, modo, files, selectedChunks }) {
  const fileTree = files.length > 0 ? summarizeProjectFiles(files) : '- Nenhum arquivo de texto reconhecido no ZIP.'
  const retrievedContext = selectedChunks.length > 0
    ? selectedChunks
        .map((chunk) => `Arquivo: ${chunk.path}\nTrecho:\n${chunk.content}`)
        .join('\n\n---\n\n')
    : 'Nenhum trecho relevante foi recuperado.'

  if (modo === 'rag') {
    return `
Você é um especialista em documentação de projetos.
Gere um README.md profissional em português do Brasil usando apenas o contexto recuperado do projeto.
Retorne somente Markdown, sem explicações extras e sem bloco de código cercando o resultado.

Nome do projeto: ${nome}

Resumo da estrutura encontrada no ZIP:
${fileTree}

Contexto recuperado pelo RAG:
${retrievedContext}

Requisitos do README:
- Título forte com o nome do projeto.
- Seção Sobre explicando o que o projeto faz com base nos arquivos analisados.
- Seção Funcionalidades com bullets objetivos.
- Seção Estrutura do projeto resumindo a arquitetura.
- Seção Tecnologias detectadas.
- Seção Como instalar e executar, inferindo scripts e comandos quando possível.
- Seção Variáveis de ambiente se houver indícios no projeto.
- Seção Contribuição e Licença.
- Linguagem clara, prática e natural.
`
  }

  return `
Você é um especialista em documentação de projetos.
Gere um README.md profissional em português do Brasil com base nas informações fornecidas.
Retorne somente Markdown, sem explicações extras e sem bloco de código cercando o resultado.

Nome do projeto: ${nome}
Descrição: ${descricao}
Tecnologias: ${tecnologias}

Requisitos do README:
- Título com o nome do projeto.
- Seção Sobre.
- Seção Tecnologias.
- Seção Como rodar o projeto.
- Seção Funcionalidades.
- Seção Licença.
- Escreva de forma objetiva e clara.
`
}

app.post('/api/generate', upload.single('arquivoZip'), async (req, res) => {
  try {
    const { nome = '', descricao = '', tecnologias = '', modo = 'manual' } = req.body

    if (!nome.trim()) {
      return res.status(400).json({ error: 'O nome do projeto é obrigatório.' })
    }

    const isRagMode = modo === 'rag'
    let files = []
    let selectedChunks = []

    if (isRagMode) {
      if (!req.file?.buffer) {
        return res.status(400).json({ error: 'Envie um arquivo ZIP para o modo RAG.' })
      }

      files = extractZipContext(req.file.buffer)
      const searchQuery = [nome, descricao, tecnologias].filter(Boolean).join(' ')
      selectedChunks = selectRelevantChunks(files, searchQuery || nome)
    }

    const prompt = buildPrompt({
      nome,
      descricao,
      tecnologias,
      modo: isRagMode ? 'rag' : 'manual',
      files,
      selectedChunks,
    })

    const response = await groq.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
    })

    const readmeGerado = response.choices?.[0]?.message?.content?.trim() || ''

    if (!readmeGerado) {
      return res.status(500).json({ error: 'A IA não retornou conteúdo.' })
    }

    return res.json({
      readme: readmeGerado,
      mode: isRagMode ? 'rag' : 'manual',
      sources: isRagMode
        ? {
            filesAnalyzed: files.length,
            chunksRetrieved: selectedChunks.length,
          }
        : undefined,
    })
  } catch (error) {
    console.error('Erro ao gerar documentação com Groq:', error)
    return res.status(500).json({ error: 'Erro interno no servidor.' })
  }
})

const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
  console.log(`Servidor da API rodando na porta ${PORT} com Groq + RAG 🚀`)
})