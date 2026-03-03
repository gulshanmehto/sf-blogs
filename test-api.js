const { GoogleGenerativeAI } = require('@google/generative-ai');
async function testKey() {
  try {
    const genAI = new GoogleGenerativeAI('AIzaSyAaV4kPJtN5TEOtWDQjNOt6wmgLb14VIdk');
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const result = await model.generateContent('Say hello');
    console.log('SUCCESS:', result.response.text());
  } catch (error) {
    console.error('ERROR OBJECT:', error);
  }
}
testKey();
