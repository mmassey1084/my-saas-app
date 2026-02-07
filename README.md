# SaaS Commerce Platform – Backend API

A production-ready Node.js and TypeScript backend API for a modern SaaS commerce platform. This service manages authentication, user accounts, subscriptions, billing, and orders, and is designed using real-world backend architecture patterns with a strong emphasis on type safety, maintainability, and clean separation of concerns.

## Features
- RESTful API built with Express
- TypeScript in strict mode for reliability and maintainability
- JWT-based authentication and role-based authorization
- Centralized shared domain types
- Stripe integration for subscriptions and billing
- Middleware for validation, rate limiting, logging, and security headers
- Environment-based configuration
- Linting and testing support
- Ready for AWS Elastic Beanstalk deployment

## Tech Stack
- Runtime: Node.js (>= 18)
- Language: TypeScript
- Framework: Express
- Authentication: JSON Web Tokens (JWT)
- Payments: Stripe
- Testing: Jest
- Linting: ESLint
- Deployment: AWS Elastic Beanstalk

## Project Structure
app/
  api/
    src/
      middleware/
      models/
      routes/
      services/
      server.ts
    dist/
    tsconfig.json
    package.json
  shared/
    types/

## Getting Started

### Prerequisites
- Node.js 18 or higher
- npm
- A Stripe account for billing features

### Installation
cd app/api
npm install

### Environment Variables
Create a `.env` file in `app/api`:
PORT=3000
DATABASE_URL=your_database_url
JWT_SECRET=your_jwt_secret
STRIPE_SECRET_KEY=your_stripe_secret_key
Never commit environment variables or secrets to version control.

## Development
npm run dev

## Build
npm run build

## Production
npm start

## Available Scripts
- npm run dev: Start development server
- npm run build: Compile TypeScript
- npm start: Run production build
- npm run test: Run tests
- npm run lint: Lint source code
- npm run typecheck: Type-check without emitting files

## Deployment
This API is configured for deployment using AWS Elastic Beanstalk. Ensure all required environment variables are set in the Elastic Beanstalk environment configuration before deploying.

## Security
The application uses JWT-based authentication, secure HTTP headers, request validation, rate limiting, and environment-based secrets management to support secure production use.

## License
MIT License


