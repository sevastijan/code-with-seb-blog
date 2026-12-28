import OpenAI from 'openai';

export const model = 'example-model-large';
export const client = () => new OpenAI();
