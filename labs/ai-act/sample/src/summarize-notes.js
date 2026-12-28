import OpenAI from 'openai';

export const model = 'example-model-small';
export const client = () => new OpenAI();
