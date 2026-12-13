# SUROY Admin Data Requirements

Use this checklist with the [integration guide](ADMIN_INTEGRATION_GUIDE.md). A required editorial field is a release checklist item. Existing database nullability can differ. Values below are examples for validation, not seed data.

## Public catalog

| Table | Required for publication | Optional | Automatically generated or retained |
| --- | --- | --- | --- |
| `destinations` | `name` **text** and `category_id` **bigint FK**. Supply `barangay` **text** and `description` **text** so the existing cards and detail page have real content. Admin explicitly sets `is_published` **boolean** after review. | `image_url`, `operating_hours`, `contact_information` **text**, `entrance_fee` **numeric PHP** (`0` for free, null for unknown), `featured` and `is_popular` **boolean**. | `destination_id` **bigint PK**. Keep the ID when editing. Publication and popularity default to false. |
| `categories` | `category_name` **text**, nonblank and unique, such as `Nature`. | — | `category_id` **bigint PK**. A destination references one category. |
| `activities`, `facilities` | `activity_name`, `facility_name` **text**, unique and nonblank, such as `Hiking` or `Restrooms`. | Link only applicable names. | `activity_id`, `facility_id` **bigint PKs**. |
| `destination_activities`, `destination_facilities` | `destination_id` and the corresponding `activity_id` or `facility_id` **bigint FKs**, one record per pair. | An empty list is valid. | Link keys come from existing records. Preserve composite uniqueness. |
| `transportation_options` | `destination_id` **bigint FK** and `transportation_type` **text**, such as `Tricycle`, for each supplied option. | `fare_min_php`, `fare_max_php` **numeric**, `estimated_minutes` **integer**, `boarding_location` **text**, such as `Public Market terminal`. Existing `instructions` remains a dashboard field. | `transportation_id` **bigint PK**. Missing facts stay null. Fare bounds must be nonnegative and ordered. |
| `storage.objects` in `destination-images` | When supplying a photo, upload JPEG, PNG, or WebP up to 5 MiB to the existing bucket and save its HTTPS URL in `destinations.image_url`. | A missing image is supported. | The dashboard generates unique object paths for replacements. The bucket serves public URLs, including URLs already shared before unpublishing. |

- [ ] Let authorized admins manage destinations, categories, activities, facilities, links, transportation, and photos. Keep dashboard mutations protected by database permissions.
- [ ] Provide Publish/Unpublish and Popular controls for `is_published` and `is_popular`. Keep the existing Featured control for `featured`. The first published featured record by ID fills the single Home card.
- [ ] Provide an optional `boarding_location` input for transport records. Keep general directions in `instructions`.
- [ ] Verify real names, locations, descriptions, prices and photo rights before publication. The existing mobile layout handles unknown visitor details without made-up values.
- [ ] Confirm guest catalog reads and linked records are restricted to published rows, including when browsing without an account.

The Map tab reads dashboard coordinates through the published catalog. Supply both latitude and longitude to display a destination pin. The dashboard continues to manage `destination_expenses`. Events, announcements, separate saved-place collections, and user-submitted official destinations are outside the existing mobile feature set.

## Private records

| Record | Required key and data | Optional or nullable | Automatically generated or platform-managed |
| --- | --- | --- | --- |
| `profiles` | `user_id` **uuid PK/FK** to `auth.users.id`. A nonblank edited `full_name` **text** is the only direct mobile update. | `full_name` may be empty on provisioning. The app falls back to the Auth name or email until a profile name exists. | Auth generates the user ID. Trusted provisioning maintains the row, `email`, and `created_at`. Manage role changes through the approved admin backend. |
| `favorites` | `user_id` **uuid FK** and `destination_id` **bigint FK**, unique as a pair. Example destination `42`. | No additional mobile fields. | The active account and selected destination supply both keys. |
| `trips` | `trip_id` **existing PK**, `user_id` **uuid FK**. The mobile update RPC takes a text `trip_name`. | `travel_date` **date** and finite nonnegative `budget_php` **numeric** can be null. The added `trip_name`, `travel_date`, and `budget_php` columns are nullable for legacy data pending a reviewed mapping. Populate real fields before exposing existing trips. Example `Weekend getaway`, `2027-03-20`, `1800.00`. | Keep the deployed primary-key type and existing IDs. The mobile preview does not create a row or generate a new ID. |
| `trip_destinations` | `trip_id` uses the matching parent PK type. `destination_id` **bigint FK** references a destination. The pair is unique. | No place selections is allowed by Edit Trip. | Owner access is derived from `trips.user_id`. The edit transaction reconciles links as a set. Unchanged links survive destination unpublishing. |

- [ ] Confirm trusted profile provisioning and owner updates using two real staging traveler accounts.
- [ ] Review any duplicate or incompatible legacy data before migrating. The migration fails rather than automatically deleting duplicate favorites/links or guessing values for older trip columns.
- [ ] Verify the existing admin RPCs for role management, user reporting and aggregate counts. Direct catalog-admin sessions have the same private owner limits as other authenticated clients.
- [ ] Keep existing personal data outside admin editing controls. Current mobile actions sync profile names and favorites and edit/delete already existing trips. Create Trip remains a preview and Add to trip remains a placeholder. Mobile does not require an admin screen to author a traveler’s private trip.
- [ ] If a user submission feature is later approved, use a private staging/moderation contract. Never automatically publish a traveler’s record to `destinations`.

## Launch checklist

- [ ] Confirm `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` point at the approved shared project. Keep service-role credentials out of both clients.
- [ ] Establish the existing admin baseline. Review and apply the catalog, owner-policy and personal-sync migrations in that order on staging. Map legacy trip display fields before exposing them. Obtain approval before applying any migration to the live project.
- [ ] Use `EXPO_PUBLIC_SUROY_CATALOG_MODE=live` in the staging development app. Test guest onboarding and browsing, signing in from a favorite action, favorite add/remove, profile changes, trip edit/delete, session restoration, account switching and a second device.
- [ ] Verify transaction rollback for a denied place, no demo data on live fetch failure, and no cross-account access from either traveler or catalog-admin clients.
- [ ] Verify that published destinations, favorites, and trips load across multiple API pages, including if the project row limit is below 200.
- [ ] Verify the unchanged interactions on physical Android/iOS devices, publish approved catalog rows, then build the mobile production release against the authorized project.
