# User Authentication and Password Reset API (Node.js, Express, MongoDB)

A REST API for **user registration, login and account management** built with **Node.js, Express and MongoDB**. Passwords are hashed with **bcrypt**, sessions use **JWT** tokens, protected routes are guarded by auth middleware, and users can reset a forgotten password through a time-limited link sent by **email** with Nodemailer.

## API endpoints

All routes are under `/api/user`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/register` | Public | Create an account (`name`, `email`, `password`, `password_confirmation`, `tc`) and get a JWT |
| POST | `/login` | Public | Log in with `email` and `password` and get a JWT |
| POST | `/send-reset-password-email` | Public | Email a password reset link that expires in 15 minutes |
| POST | `/reset-password/:id/:token` | Public | Set a new password using the link's user ID and token |
| POST | `/changepassword` | Protected | Change the logged-in user's password |
| GET | `/loggeduser` | Protected | Get the logged-in user's details (without the password) |

Protected routes need the token in the request header: `Authorization: Bearer <token>`.

## How it works

- **Registration** checks for an existing email, required fields, matching passwords and accepted terms (`tc`), then hashes the password with a bcrypt salt before saving it.
- **Login** compares the password with `bcrypt.compare` and returns a JWT that is valid for 5 days.
- **Auth middleware** (`checkUserAuth`) verifies the Bearer token and attaches the user, minus the password, to the request.
- **Password reset** signs a token with a secret made of the user's ID plus the server secret, so each link only works for that user and expires after 15 minutes.

## Tech stack

Node.js, Express, MongoDB with Mongoose, JSON Web Tokens, bcryptjs, Nodemailer, dotenv, CORS

## How to run

1. Install [Node.js](https://nodejs.org) and set up a MongoDB database (local, or free on [MongoDB Atlas](https://www.mongodb.com/atlas)).
2. Install the dependencies:

```bash
npm install
```

3. Create a `.env` file in the project root:

```env
PORT=8200
MONGODB_URI=<your MongoDB connection string>
JWT_SECRET_KEY=<any long random string>
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=<your Gmail address>
EMAIL_PASS=<your Gmail app password>
EMAIL_FROM=<sender address shown in emails>
```

For Gmail, use an [app password](https://support.google.com/accounts/answer/185833) rather than your normal password.

4. Start the server:

```bash
npm run dev    # with auto-restart (nodemon)
npm start      # plain Node.js
```

The API runs at `http://localhost:8200`. You can test the endpoints with Postman, Thunder Client or `curl`.

## Project structure

```
index.js                         Express app, CORS, JSON parsing, MongoDB connection and server start
routes/userRoutes.js             Public and protected routes
controllers/userController.js    Registration, login, password change and reset logic
middlewares/auth-middleware.js   JWT verification for protected routes
models/userModel.js              Mongoose user schema (name, email, password, tc)
```
