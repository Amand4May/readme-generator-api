const express = require('express');
const cors = require('cors');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();

// Permite que o frontend (na porta 5173) converse com este backend
app.use(cors());
app.use(express.json());

// Inicializa o Gemini com a sua chave secreta
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`)
  .then(res => res.json())
  .then(data => {
    const modelos = data.models?.map(m => m.name).filter(nome => nome.includes('gemini')) || data;
    console.log("👉 Modelos liberados para sua chave:", modelos);
  })
  .catch(err => console.error("Erro ao buscar modelos:", err));

app.post('/api/generate', async (req, res) => {
  try {
    // Recebe os dados que vieram do formulário do frontend
    const { nome, tecnologias, descricao } = req.body;

    // O "Prompt Invisível" com as regras de negócio
    const prompt = `
      Você é um desenvolvedor sênior especialista em documentação de software.
      Crie um arquivo README.md profissional, limpo e elegante para o seguinte projeto:
      
      - Nome do Projeto: ${nome}
      - Tecnologias Utilizadas: ${tecnologias}
      - Descrição: ${descricao}

      O README deve conter as seguintes seções estruturadas:
      1. Título e Badges (crie badges ilustrativas das tecnologias)
      2. Sobre o Projeto
      3. Tecnologias Utilizadas (em formato de lista)
      4. Pré-requisitos e Como rodar o projeto (passo a passo)
      5. Licença

      IMPORTANTE: Retorne APENAS o código Markdown puro. Não inclua textos como "Aqui está o README" ou explicações extras.
    `;

    // Escolhe o modelo mais rápido e eficiente do Gemini
    const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" });
    
    // Faz a chamada para a IA
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Envia o texto gerado de volta para o frontend
    res.json({ readme: text });

  } catch (error) {
    console.error("Erro ao gerar documentação:", error);
    res.status(500).json({ error: 'Erro interno ao gerar o README.' });
  }
});

// Inicia o servidor na porta 3000
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor da API rodando na porta ${PORT} 🚀`);
});