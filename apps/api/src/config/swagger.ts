import swaggerJsdoc from 'swagger-jsdoc';

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Holstein Nutrition Enterprise API',
      version: '1.0.0',
      description:
        'Centralized REST API (/api/v1) powering the Holstein Customer E-commerce Website, Enterprise Web Admin Panel, and Unified Android Application.',
    },
    servers: [
      { url: '/api/v1', description: 'API v1 Base Path' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ['./src/modules/**/*.ts'],
});
