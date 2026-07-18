# Supabase Redirect URL Setup

To ensure the "Forgot Password" feature works correctly in both development and production, you need to configure the **Redirect URLs** in your Supabase Dashboard.

## Step-by-Step Instructions

1.  **Open Supabase Dashboard**: Go to [Supabase]() and select your project.
2.  **Go to Authentication**: Click on the **Authentication** icon in the left sidebar.
3.  **URL Configuration**: Click on **URL Configuration** in the settings.
4.  **Configure Site URL**:
    -   For **production**: Set **Site URL** to your deployed domain (e.g., `https://yourdomain.com`)
    -   For **development**: You can temporarily set it to `http://localhost:8080`
5.  **Add Redirect URLs** (you can add multiple):
    -   **For localhost development**:
        -   `http://localhost:8080/auth?type=recovery`
        -   `http://localhost:8080/auth`
    -   **For production** (replace with your actual domain):
        -   `https://yourdomain.com/auth?type=recovery`
        -   `https://yourdomain.com/auth`
6.  **Save Changes**: Click **Save**.

## Why this is necessary
When Supabase sends a password reset email, the link redirects through Supabase's servers back to your application. If the URL isn't whitelisted in your project settings, the redirect will fail with errors like "invalid link" or "otp expired".

## For Production Deployment
> [!IMPORTANT]
> When you deploy your app online, make sure to:
> 1. Update the **Site URL** to your production domain
> 2. Add your production URLs to the **Redirect URLs** list
> 3. The forgot password feature will then work automatically without any code changes

## For Android App

### Testing NOW (Before Deployment)
> [!TIP]
> Since you're using the Android app now before deploying to production:
> 1. **Add this redirect URL in Supabase** (Authentication → URL Configuration → Redirect URLs):
>    - `boutiqueluxe://auth?type=recovery`
> 2. **That's it!** The custom scheme `boutiqueluxe://` works without needing a deployed website
> 3. **Build and sync the app**:
>    ```bash
>    npm run build
>    npx cap sync android
>    ```
> 4. Test it: Request a password reset in the app, check your email, and click the link - it will open in your app!

### After You Deploy (Future)
> [!NOTE]
> When you eventually deploy your website:
> 1. Add your production domain to Supabase redirect URLs: `https://yourdomain.com/auth?type=recovery`
> 2. Update `boutiqueluxemanager.app` in AndroidManifest.xml to your real domain
> 3. Rebuild: `npm run build && npx cap sync android`


## Localhost Development Tips
> [!TIP]
> If you see "otp expired" errors on localhost:
> - Request a fresh password reset link
> - Click the link only once (browser extensions that "pre-fetch" links can trigger the token early)
> - Make sure `http://localhost:8080` is in your redirect URLs list
