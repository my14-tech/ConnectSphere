# ConnectSphere

ConnectSphere is a beginner-friendly social media platform built with FastAPI and a simple frontend.

## Features
- Authentication
- Posts
- Likes
- Comments
- User Profile
- Follow System
- Better Feed
- Search Users
- Bookmarks
- Edit Profile
- Profile Picture Upload

## Backend Setup
1. Create and activate a virtual environment.
2. Install dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
3. Start the server:
   ```bash
   uvicorn app.main:app --reload --app-dir backend
   ```

## Frontend Setup
Open [frontend/index.html](frontend/index.html) in a browser, or serve the folder with a static server.

## Deployment Notes
- Use environment variables for secrets.
- Deploy the FastAPI backend on Render, Railway, or Azure.
- Serve static uploads from cloud storage in production.
- Consider PostgreSQL for scalability.

## Interview Talking Points
- Clean separation of routes, schemas, and models
- Authentication with JWT
- Relationship modeling for users, posts, likes, comments, follows, and bookmarks
- Extensible architecture for future features
