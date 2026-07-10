const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { OpenAI } = require('openai'); // Continuamos usando o pacote que você já instalou!

const app = express();
app.use(cors());
app.use(express.json());

// O Truque Mágico: Apontamos a biblioteca da OpenAI para a URL do Groq
const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1"
});

app.post('/api/generate', async (req, res) => {
  try {
    const { nome, descricao, tecnologias } = req.body;

    const prompt = `
      Crie um arquivo README.md estruturado e profissional para o seguinte projeto:
      - Nome do Projeto: ${nome}
      - Descrição: ${descricao}
      - Tecnologias utilizadas: ${tecnologias}
      
      Por favor, retorne APENAS o código em Markdown, contendo seções como Título, Sobre, Tecnologias, Como rodar o projeto e Licença.
    `;

    // Chamando o Llama 3 (modelo gratuito e incrivelmente rápido)
    const response = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant", 
      messages: [{ role: "user", content: prompt }],
    });

    const readmeGerado = response.choices[0].message.content;
    
    res.json({ readme: readmeGerado });

  } catch (error) {
    console.error("Erro ao gerar documentação com Groq:", error);
    res.status(500).json({ error: "Erro interno no servidor." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor da API rodando na porta ${PORT} com Llama 3 (Via Groq) 🚀`);
});