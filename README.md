# Post Planner

Upload your photo, video or music, answer a few quick questions, and get platform-native copy, hashtags and the best times to post.

Each platform uses its own structure: Instagram gets a caption, hook, cover text and alt text; YouTube gets a title, description, tags and chapters; TikTok, LinkedIn, X and Shorts each get their own set.

## Run
1. Install Node 18 or newer.
2. `cp .env.example .env` and add your free `GEMINI_API_KEY` from Google AI Studio (optional; without it the built-in template engine is used).
3. `npm start`, then open http://localhost:3000

No dependencies to install. To deploy, run it on any Node host (Render, Railway, Fly, a VPS) and set the same environment variables.

## Notes
- Photos are sent to the AI as an image. For video, 4 frames are captured in the browser, along with duration, shape and (when readable) the audio's tempo and loudness. Music is analysed in the browser for tempo, loudness and brightness. Only those frames and numbers are sent, never the whole file.
- The AI cannot hear audio or lyrics, so for music it relies on those measurements plus your note and file name. Mention the song or genre in the note for better copy.
- Without a Gemini key the app cannot look at your file; it uses the file name and your note with templates.
- Best times are research-based starting points adapted to your goal and audience, not live analytics of your account. Check your own Insights after 2 to 3 weeks and adjust.
- Never put your API key in the browser; it stays in server.js.
- Uses the Gemini API free tier. Free limits are per day and per minute and vary by model; if you hit them the app says so and falls back to templates. If you see a model-not-found message, set GEMINI_MODEL in .env to a current Flash model.
