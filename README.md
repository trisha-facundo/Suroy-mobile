# Suroy Mobile

Suroy Mobile is an Expo app for discovering destinations and planning trips in Santo Tomas, Davao del Norte.

## Client business rules

### Guest access and traveler accounts

- Guests can skip onboarding and browse published destinations on Home, in Categories, and on the Map. Saving a favorite, managing trips, and editing a profile require sign-in.
- Sign-in requires a valid email address and password. Sign-up also requires a full name and matching password confirmation. Travelers confirm their email when the authentication service requires it.
- Signed-in travelers can edit their own name and upload a private JPEG, PNG, or WebP profile photo of up to 5 MiB. The account email is read-only in Edit Profile. Home uses the traveler's name when available.
- Live favorites and trips persist for the signed-in account. The backend limits access to the account that owns the records.

### Destinations and transportation

- Authorized admins manage the official catalog. Destinations are published by default when created. Travelers and guests can browse published destinations.
- Home shows all published **Featured** destinations in a carousel. If none are featured, Home shows the first published destination by ID. The admin's **Popular** flag controls the Popular Places list.
- Home category tiles open a filtered Categories grid. **All** shows the full published catalog.
- A published destination needs valid latitude and longitude to appear as a map pin or receive in-app driving directions. Tapping a destination pin opens its details.
- Transportation options belong to a destination by ID. Each option can show a transport type, fare in Philippine pesos, estimated time, boarding location, and instructions. A zero fare is free and an unspecified fare is shown as unavailable.

### Favorites, trips, and budgets

- A traveler can favorite a published destination once. Tapping its favorite button again removes it.
- Creating a trip requires a nonblank name, a travel date, and at least one published destination. The trip, selected destinations, and allocated budget save together.
- A traveler can edit or delete their own trips. **Add to trip** selects an existing owned trip or opens a new trip with that destination selected. A destination can appear only once in the same trip.
- A new trip uses the total set in **Categories → Budget** during the session. Without a saved preference, it uses the estimated entrance fees when every selected place has a known fee. The estimate uses the number of travelers in the budget dialog, or one traveler by default. **Edit Trip** shows and lets the traveler change or clear the saved budget in Philippine pesos.

### Device location and directions

- **My location** asks for foreground location permission and places a pin from a device fix. Approximate and recent last-known positions are labeled when used.
- **Get directions** sends the starting and destination coordinates to the configured road-routing service. Automatic directions follow location updates while active. If a device fix is unavailable, the traveler can select a starting point on the map.

See the [Admin Data Requirements](docs/ADMIN_DATA_REQUIREMENTS.md) and [Admin Integration Guide](docs/ADMIN_INTEGRATION_GUIDE.md) for the backend fields, ownership rules, and deployment requirements.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
