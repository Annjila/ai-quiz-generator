import 'dotenv/config';
import readline from 'readline/promises';
import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});


const systemInstruction = `You are an educational quiz generator.
Create multiple-choice questions with four options.
Include exactly one correct answer.
The correct answer must match one of the options.
Match the difficulty the user asks for.`;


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

async function main() {
  console.log('Welcome to the AI Quiz Generator!');

  // 4. Ask the user for input
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const topic = await rl.question('Topic: ');
  const difficulty = await rl.question('Difficulty: ');
  const numQuestions = await rl.question('No of Questions: ');
  rl.close();

  
  const prompt = `Create a ${difficulty} quiz about ${topic} with ${numQuestions} questions.`;

  
  let response;
  let delay = 2000;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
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
      if (attempt === 4) {
        console.log('Giving up. Please try again later.');
        return;
      }
      console.log(`Retrying in ${delay / 1000} seconds...`);
      await wait(delay);
      delay = delay * 2; 
    }
  }

  
  const quiz = JSON.parse(response.text);

  
  quiz.questions.forEach((q, index) => {
    console.log(`\nQuestion ${index + 1}: ${q.question}`);
    q.options.forEach((option) => {
      console.log(option);
    });
    console.log(`Correct answer: ${q.correct_answer}`);
  });
}


main();