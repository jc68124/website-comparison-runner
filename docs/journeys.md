# Browser journeys

Each capture begins with a clean browser context. The same declarative steps are applied on both sides. Create an independent profile for each workflow checkpoint. Only use authorised test accounts and read-only or reversible actions.

Set a WCR_SECRET_* environment variable before launching the application for a fillSecret step. Ordinary fill values are stored in the profile; never enter secrets there. Step failures report the step number, not the underlying browser error. Screenshots, DOM text and console messages can still contain sensitive data. A dedicated secret vault, TOTP helper, side-specific actions, and visual journey editor are future work.
