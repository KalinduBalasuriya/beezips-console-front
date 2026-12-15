---
name: connect-api
description: Connect an existing frontend form to an already-developed ASP.NET Core backend API endpoint using the provided DTO and cURL example.
argument-hint: "[feature or endpoint name]"
---

# Connect Frontend Form to Backend API

## Objective

Connect an existing frontend form to an already-developed
ASP.NET Core backend API endpoint.

The user will provide:

1. Confirmation that the backend endpoint is implemented.
2. Expected request DTO from the .NET backend.
3. A sample cURL request.
4. The frontend form or feature to connect.

## 1. Understand the API Contract

- Read the provided DTO carefully.
- Identify required and optional properties.
- Understand property names, data types, nested objects,
  arrays, and nullable properties.
- Use the cURL example to understand the HTTP method,
  URL, headers, and request body.
- Treat the provided DTO and cURL as the source of truth.
- Never invent request properties or assume API behavior.

## 2. Inspect the Existing Frontend Architecture

Before making changes, inspect:

- Existing API configuration and base API.
- Existing RTK Query API files and endpoint patterns.
- Existing TypeScript DTO/type definitions.
- The target form component.
- Existing form validation and submission patterns.
- Existing error handling and notification patterns.

Follow the project's existing conventions.

Do not introduce a new API architecture.

## 3. Implement the API Integration

- Add the endpoint using the existing RTK Query setup.
- Use the correct HTTP method and request body.
- Create or update TypeScript types based on the .NET DTO.
- Use the existing API base URL and shared headers.
- Add appropriate providesTags or invalidatesTags
  when cached data needs to be refreshed.
- Do not duplicate the base API configuration.

## 4. Connect the Form Submission

- Connect the form's submit handler to the API mutation.
- Map form values to the exact backend DTO structure.
- Handle loading and submission states.
- Prevent duplicate submissions while the request is pending.
- Display meaningful success and error feedback.
- Reset or preserve the form according to existing project
  conventions and the operation's outcome.

## 5. Verify the Implementation

- Check that the request payload matches the .NET DTO.
- Check that the endpoint URL and HTTP method match cURL.
- Check TypeScript types.
- Run available linting and type-checking commands.
- Fix issues caused by your changes.

## Important Restrictions

- Only modify the frontend.
- Do not modify the .NET backend.
- Do not change unrelated functionality.
- Do not create unnecessary files or abstractions.
- Do not assume a successful API response without checking
  the existing backend contract.
- If essential API information is missing, ask the user
  before making assumptions.

## Final Response

Explain:

1. Which files were created or modified.
2. How the API endpoint was integrated.
3. How the form submission works.
4. How loading, success, and error states are handled.
5. Which verification commands were run and their results.
