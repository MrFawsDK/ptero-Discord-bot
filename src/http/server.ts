import express, { type Request, type Response } from 'express';

const app = express();
app.use(express.json());

app.get('/health', (_request: Request, response: Response) => {
  response.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((_request: Request, response: Response) => {
  response.status(404).json({ error: 'Not found' });
});

export function startHttpServer() {
  const server = app.listen(0, '127.0.0.1', () => {
    const address = server.address();
    if (typeof address === 'object' && address) {
      console.log(`[http] Listening on http://127.0.0.1:${address.port}`);
    }
  });

  return server;
}
