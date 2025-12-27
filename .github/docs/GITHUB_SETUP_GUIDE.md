# GitHub Setup Guide

Follow these steps to publish your Boutique Luxe Manager project to GitHub:

## Step 1: Create a GitHub Repository

1. Go to [GitHub.com](https://github.com)
2. Click the **"+"** icon in the top right → **"New repository"**
3. Fill in:
   - **Repository name**: `boutique-luxe-manager`
   - **Description**: "A comprehensive boutique management system"
   - **Visibility**: Public (to showcase your work)
   - **Initialize repository**: Leave unchecked (we'll push existing code)
4. Click **"Create repository"**

## Step 2: Initialize Git Locally

Open PowerShell in the project directory and run:

```powershell
git init
git add .
git commit -m "Initial commit: Boutique Luxe Manager project"
```

## Step 3: Connect to GitHub & Push

Replace `YOUR_USERNAME` with your GitHub username:

```powershell
git remote add origin https://github.com/YOUR_USERNAME/boutique-luxe-manager.git
git branch -M main
git push -u origin main
```

## Step 4: Configure GitHub (Optional but Recommended)

### Add a License
1. Go to your repository on GitHub
2. Click **"Add file"** → **"Create new file"**
3. Name it `LICENSE`
4. GitHub will offer to add a license template - select **MIT License**

### Add Topics
1. Go to **Settings** → **General**
2. Under "Repository topics", add:
   - `react`
   - `typescript`
   - `supabase`
   - `tailwindcss`
   - `boutique-management`

### Add a Cover Image
1. Create a screenshot of your dashboard
2. Go to **Settings** → **Social preview**
3. Upload the image

## Step 5: Update Your Environment

**Important**: Make sure your `.env.local` is in `.gitignore` so your API keys aren't exposed!

Verify:
```powershell
git status
```

You should NOT see `.env.local` in the output.

## Step 6: Create a CONTRIBUTING Guide (Optional)

If you want others to contribute, create `CONTRIBUTING.md`:

```markdown
# Contributing to Boutique Luxe Manager

## Getting Started
1. Fork the repository
2. Clone your fork
3. Create a feature branch: `git checkout -b feature/your-feature`
4. Make changes and commit: `git commit -am 'Add feature'`
5. Push to your branch: `git push origin feature/your-feature`
6. Submit a Pull Request

## Code Style
- Use TypeScript for type safety
- Follow existing component structure
- Use Shadcn/ui components for UI
- Format code with ESLint: `npm run lint`
```

## Step 7: Update package.json (Optional)

Update the `repository` field in `package.json`:

```json
"repository": {
  "type": "git",
  "url": "https://github.com/YOUR_USERNAME/boutique-luxe-manager.git"
}
```

## Verification Checklist

- ✅ `.gitignore` excludes `.env.local`
- ✅ `README.md` is professional and complete
- ✅ `package.json` has correct project name
- ✅ No Loveable references in code
- ✅ `vite.config.ts` doesn't reference lovable-tagger
- ✅ All dependencies are listed (run `npm install` after cloning should work)

## Next Steps

After pushing to GitHub:

1. **Add a Workflow Badge** to README (optional):
   ```markdown
   [![GitHub Stars](https://img.shields.io/github/stars/YOUR_USERNAME/boutique-luxe-manager?style=social)](https://github.com/YOUR_USERNAME/boutique-luxe-manager)
   ```

2. **Share Your Repository**:
   - Add link to your portfolio
   - Share on Twitter/LinkedIn
   - Submit to relevant GitHub lists

3. **Keep it Updated**:
   - Commit your improvements regularly
   - Document new features in README
   - Respond to issues and pull requests

## Troubleshooting

**Problem**: "fatal: 'origin' does not appear to be a 'git' repository"
- **Solution**: Run `git init` first

**Problem**: Changes not showing on GitHub
- **Solution**: Ensure you've pushed: `git push origin main`

**Problem**: .env.local is showing in git
- **Solution**: 
  ```powershell
  git rm --cached .env.local
  git commit -m "Remove .env.local from git"
  ```

## Step 8: Deploy the Website (Live on Internet)

To make your website accessible to anyone:
1. Go to [Vercel.com](https://vercel.com)
2. Connect your GitHub account.
3. Import your `boutique-luxe-manager` repository.
4. **Important**: In the "Environment Variables" section, add your Supabase keys from `.env.local`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. Click **Deploy**. Your website will be live (e.g., `boutique-luxe.vercel.app`)!

## Step 9: Use Both Website & APK

Since both platforms connect to the same **Supabase** database:
- **Real-time Sync**: If you create a bill on the APK, it will show up on the website instantly.
- **Single Source of Truth**: You don't need to do anything extra. Just log in with the same account on both.

## Step 10: Push Mobile Files to GitHub

When you push your code, the `android/` folder and `capacitor.config.ts` will be included. This is good because it allows you (or others) to build the APK from any computer with Android Studio.

Good luck! 🚀

