# Android Testing Guide - Insights Detail Views

This guide provides step-by-step instructions for testing the new Insights detail views feature on the Android app.

## Prerequisites

- Android Studio installed
- Android device or emulator configured
- Node.js and npm installed

## Build and Deploy Steps

### 1. Build the Web Application

```bash
npm run build
```

This compiles the React application into optimized production files in the `dist` directory.

### 2. Sync with Capacitor

```bash
npx cap sync android
```

This command:
- Copies the built web assets to the Android project
- Updates native dependencies
- Ensures the Android project is in sync with your web code

### 3. Open in Android Studio

```bash
npx cap open android
```

This opens the Android project in Android Studio.

### 4. Run on Device/Emulator

In Android Studio:
1. Select your target device (physical device or emulator)
2. Click the **Run** button (green play icon) or press `Shift + F10`
3. Wait for the app to build and install

## Testing Checklist

### Navigation
- [ ] App launches successfully
- [ ] Login/signup works correctly
- [ ] Navigate to the Insights page from the sidebar

### Metric Cards
- [ ] All 6 metric cards are visible
- [ ] Cards display correct icons and labels
- [ ] Cards show ₹0 values (if no data exists)

### Dialog Functionality
Test each metric card by tapping on it:

#### Net Revenue
- [ ] Dialog opens with title "Net Revenue Details"
- [ ] Shows "Total Items: 0" and "Total Amount: ₹0"
- [ ] Displays table headers: Date, Description, Status, Amount
- [ ] Shows "No data available for this period" message
- [ ] Close button (X) works correctly

#### Liabilities
- [ ] Dialog opens with title "Liabilities Details"
- [ ] Shows correct summary and table structure
- [ ] Close button works

#### Expenses
- [ ] Dialog opens with title "Expenses Details"
- [ ] Table shows "Category" column instead of "Status"
- [ ] Close button works

#### Net Profit
- [ ] Dialog opens with title "Net Profit Details"
- [ ] Shows correct data structure
- [ ] Close button works

#### Dupatta Dying Revenue
- [ ] Dialog opens with title "Dupatta Dying Revenue Details"
- [ ] Shows correct data structure
- [ ] Close button works

#### Dying Expense
- [ ] Dialog opens with title "Dying Expense Details"
- [ ] Shows correct data structure
- [ ] Close button works

### Responsiveness
- [ ] Dialogs fit properly on the screen
- [ ] Text is readable (not too small)
- [ ] Buttons are easily tappable
- [ ] Scrolling works if content is long
- [ ] No horizontal overflow

### Time Period Filters
- [ ] "Today" filter works
- [ ] "This Week" filter works
- [ ] "This Month" filter works (default)
- [ ] "All Time" filter works
- [ ] Changing filters updates the dialog data

### Performance
- [ ] Dialogs open quickly (< 1 second)
- [ ] No lag when switching between dialogs
- [ ] App remains responsive during data loading
- [ ] Loading indicator appears when fetching data

### Edge Cases
- [ ] Tapping outside the dialog closes it
- [ ] Back button closes the dialog
- [ ] Multiple rapid taps don't cause issues
- [ ] App handles network errors gracefully

## Testing with Real Data

To test with actual data:

1. **Create Bills**:
   - Navigate to "Multi Bill" page
   - Create a few test bills with different statuses (Paid, Pending)

2. **Add Expenses**:
   - Navigate to "Expenses" page
   - Add some test expenses with different categories

3. **Add Dupatta Dying Records**:
   - Navigate to "Dupatta Dying" page
   - Create some test records

4. **Return to Insights**:
   - Navigate back to the Insights page
   - Verify that metric cards now show non-zero values
   - Click on each card to see detailed breakdowns

## Troubleshooting

### Dialog Not Opening
- Check browser console for errors (use Chrome DevTools for Android)
- Verify that the click event is being triggered
- Ensure Supabase connection is working

### Data Not Loading
- Check network connectivity
- Verify Supabase credentials in `.env.local`
- Check that the user is authenticated
- Review Supabase logs for query errors

### UI Issues
- Clear app cache and reinstall
- Verify that `npx cap sync android` was run after code changes
- Check for CSS conflicts in browser DevTools

### Build Errors
- Run `npm install` to ensure all dependencies are installed
- Delete `node_modules` and `package-lock.json`, then run `npm install` again
- Check for TypeScript errors: `npm run type-check` (if available)

## Reporting Issues

If you encounter any issues during testing, please note:
1. **Device/Emulator**: Model and Android version
2. **Steps to Reproduce**: Exact steps that caused the issue
3. **Expected Behavior**: What should have happened
4. **Actual Behavior**: What actually happened
5. **Screenshots**: If applicable, capture screenshots of the issue
6. **Console Logs**: Any error messages from the console

## Next Steps

After successful Android testing:
1. Test on different Android versions (if possible)
2. Test on different screen sizes (phone, tablet)
3. Perform user acceptance testing
4. Deploy to production (Google Play Store or internal distribution)

---

**Last Updated**: January 2025  
**Feature**: Insights Detail Views  
**Status**: Ready for Android Testing
