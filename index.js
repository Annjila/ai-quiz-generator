import 'dotenv/config';
import readline from 'readline/promises';
import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const history = [];

const systemInstruction = `You are an educational quiz generator.
Create multiple-choice questions with four options.
Include exactly one correct answer.
The correct answer must match one of the options.
Match the difficulty the user asks for.
If the user asks for a change such as "make it harder", update the previous quiz using the earlier messages.`;


const quizSchema = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          correct_answer: { type: Type.STRING },
          difficulty: { type: Type.STRING },
        },
        required: ['question', 'options', 'correct_answer', 'difficulty'],
      },
    },
  },
  required: ['questions'],
};


function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendHistory() {
  let response;
  let delay = 2000;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: history,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: quizSchema,
        },
      });
      break;
    } catch (error) {
      console.log(`Attempt ${attempt} failed: ${error.message}`);
      if (attempt === 4) return null;
      console.log(`Retrying in ${delay / 1000} seconds...`);
      await wait(delay);
      delay = delay * 2;
    }
  }

  return response;
}

async function chatTurn(userMessage) {
  history.push({ role: 'user', parts: [{ text: userMessage }] });

  const response = await sendHistory();
  if (!response) {
    history.pop();
    console.log('Sorry, I could not get a response. Please try again later.');
    return;
  }

  history.push({ role: 'model', parts: [{ text: response.text }] });
  const quiz = JSON.parse(response.text);

  quiz.questions.forEach((q, index) => {
    console.log(`\nQuestion ${index + 1}: ${q.question}`);
    q.options.forEach((option) => {
      console.log(option);
    });
    console.log(`Correct answer: ${q.correct_answer}`);
  });
}

async function main() {
  console.log('Welcome to the AI Quiz Generator!');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const topic = await rl.question('Topic: ');
  const difficulty = await rl.question('Difficulty: ');
  const numQuestions = await rl.question('No of Questions: ');

  const prompt = `Create a ${difficulty} quiz about ${topic} with ${numQuestions} questions.`;
  await chatTurn(prompt);

  while (true) {
    const userMessage = await rl.question('You: ');
    const trimmedMessage = userMessage.trim();
    if (trimmedMessage.toLowerCase() === 'exit') break;
    if (!trimmedMessage) continue;

    await chatTurn(trimmedMessage);
  }

  rl.close();
}


main();