
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

module.exports = function (passport) {

  // Select callback URL based on development environment
  const baseUrl =
    process.env.APP_ENV === 'tunnel'
      ? process.env.TUNNEL_URL
      : process.env.LOCAL_URL;

  // Validate environment configuration
  if (!process.env.GOOGLE_CLIENT_ID) {
    throw new Error('GOOGLE_CLIENT_ID is missing in environment variables');
  }

  if (!process.env.GOOGLE_CLIENT_SECRET) {
    throw new Error('GOOGLE_CLIENT_SECRET is missing in environment variables');
  }

  if (!baseUrl) {
    throw new Error('Google OAuth base URL is missing in environment variables');
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `${baseUrl}/auth/google/callback`
      },

      async (accessToken, refreshToken, profile, done) => {
        try {

          // Check Google email
          const googleEmail = profile.emails?.[0];

          if (!googleEmail || googleEmail.verified !== true) {
            return done(null, false);
          }

          const email = googleEmail.value.toLowerCase();

          // Find existing Google account
          let user = await User.findOne({
            googleId: profile.id
          });

          if (!user) {

            // Check whether email already exists
            user = await User.findOne({ email });

            if (user) {

              // Prevent linking a different Google account
              if (user.googleId && user.googleId !== profile.id) {
                return done(null, false);
              }

              user.googleId = profile.id;
              await user.save();

            } else {

              // Create a new Google user
              user = await User.create({
                name: profile.displayName,
                email,
                googleId: profile.id,
                authProvider: 'google',
                isVerified: true
              });

            }
          }

          // Prevent blocked users from logging in
          if (user.isBlocked) {
            return done(null, false);
          }

          return done(null, user);

        } catch (error) {
          console.error('Google authentication error:', error);
          return done(error, null);
        }
      }
    )
  );
};
