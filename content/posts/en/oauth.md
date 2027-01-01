---
title: "How authorization works with OAuth"
description: "An overview of OAuth 1.0 and OAuth 2.0: actors, flows and why OAuth is authorization, not authentication."
publishDate: "2022-09-10"
tags: ["authentication", "authorization", "sso"]
---

## What is OAuth? How does it work?

OAuth is a network authorization protocol designed to work over HTTP. It consists of an authorization server issuing an access token to a third-party client, after approval by the user who owns the resource being accessed. All of this is essential for modern apps built around APIs. APIs provide access to the data or services of an application or service.

In the past, a user had to share their credentials with the application to enable API calls: this granted more access than necessary and did not protect the login credentials.

Today the protocol provides a better solution for apps and API calls. In fact, we can describe it as a system of "delegated access". It is commonly used on the Internet to let applications and websites access users' information without giving them any passwords or credentials.

## OAuth 1.0

OAuth 1.0 was the first version of the protocol, designed to authorize third parties to manage private documents without sharing passwords, thus ensuring delegated access to a specific client for specific resources and for a limited time.

The protocol has since been "upgraded" because it had security flaws regarding confidentiality: although it ensured that the client did not access unwanted information, it did not ensure that the use of authorized resources stayed within the intended scope. In fact, OAuth recommended that the server protect itself with TLS. For data integrity, HTTPS is required: secure HTTP with asymmetric encryption that protects against "Man in the Middle" attacks.

Another problem was "phishing", where the user could be directed to a fake login page of the server and consequently asked to enter their credentials.

## OAuth 2.0 (current)

The upgrade to OAuth 2.0 increased the level of reliability. Its operating principle is the same, with the same actors, but it has a clear separation of roles, including the introduction of an intermediary between client and server.

The intermediary is responsible for managing authorization tokens for the client; the server acting as intermediary can be the same one hosting the resources being accessed (for example, authorization via Google and requests to Google APIs such as Google Maps).

OAuth provides a solution for authorization, not authentication!

It therefore allows an application to make API calls on its own behalf or on behalf of a user, with the call restricted to the scope of an authorized request. The authentication step in OAuth 2.0 validates that the user is authorized to give consent to authorize an access request for a specific resource. The access token is intended exclusively for API access and not for conveying information about the authorization event. The token also has a longer, extendable lifetime.

## Actors in OAuth

- **User** (Resource Owner): the person who can grant access to a portion of their account. The person can grant access to the protected resources on the "Resource Server"
- **Resource Server**: the server used to access the protected resources (via an API service)
- **Client**: the application trying to gain access to the user's account, which requests the user's permission before being able to access the protected resources
- **Authorization Server**: a server trusted by the Resource Server that provides the interface where the user approves or denies the access request. With OAuth 2.0 it can also coincide with the Resource Server

## Tokens in OAuth

- **Authorization Code**: an opaque intermediate code returned to an app and used to obtain an access token and an optional refresh token. Each authorization code can be used only once!
- **Access Token**: a code used by the app to access the API. It represents the application's authorization to call the API and has an expiration
- **Refresh Token**: an optional code that an application can use to request a new access token when the previous one has expired

## How are authorizations handled?

The OAuth protocol defines 4 methods by which applications obtain authorization to call APIs. Each method uses a different type of credential to represent authorization: these authorization types are called "**Authorization Grant**".

The type of grant to use depends on the app's use case.

### Types of Authorization Grant:
- Authorization code grant
- Implicit grant
- Resource owner password credential grant
- Client credential grant

## Authorization Code Grant

The Authorization Code Grant uses two types of request from the application to the authorization server to obtain an access token. This authorization mechanism also uses a proof key for the exchange called "**Key for Code Exchange (PKCE)**".

<a href="https://ibb.co/2g7T7Nt"><img src="https://i.ibb.co/m6C3C8q/authgrant.jpg" alt="authgrant" border="0"></a>

1. First, the user accesses the application
2. Then the first request happens: the user's browser is redirected to the authorization endpoint at the Authorization Server with a request to authorize an API call on the user's behalf.
3. The browser redirect lets the Authorization Server interact with the user to authenticate them and obtain their consent for the authorization request.
4. By authenticating, the user grants authorization for the API request to the server
5. After obtaining authorization, the server redirects the user's browser back to the application along with an authorization code (Authorization Code)
6. From here a series of important communication exchanges begins, hidden from the user, between the application and the server. The app uses the authorization code to send the second request, called a "backchannel request", to the authorization server's token endpoint to obtain the Access Token. In addition, the app receives another token called a "Refresh Token". This token can be used to request a new API call, skipping the initial steps.
7. Once the app has the Access Token, it uses it to request access to the Resource Server to use the API. Finally, the Resource Server validates with the Authorization Server and returns the response to the application, which then displays the information to the user

The diagram shows the use of the **PKCE key**. PKCE can be used as an authorization and token request mechanism to ensure that the application that requested an authorization code is the same application that uses that code to request the access token. **In essence, using this key also verifies the authenticity of the application that will use the API request**.

### PKCE: how does this verification work?

During the first request, the authorization server has the application send it this "Code Challenge" (created by the app to identify itself and cryptographically protected); this code is verified in step 6 when requesting the Access Token (you can also see it in the diagram as the "code verification").

This step is important for security, especially with public clients and mobile apps, where **MITM - Man In The Middle** attacks could occur. If this check were absent, attackers could intercept the authorization code. Full protection against the attack is ensured by the authorization server checking that the Authorization Code and Access Token are correct and that it is the same application that requested them.

## The other types of authorization

- **Implicit Grant**: developed for public clients such as single-page applications. Using this grant returns an access token to the application in a single request. It does not support token endpoint calls to an authorization server; to compensate, the implicit grant makes the authorization server respond to an authorization request by returning the tokens to the app in a fragmented, hashed URL. Moreover, by returning the token in a URL, it exposes the token in the browser in a dangerous way.
- **Resource Owner Password Credential Grant**: here the application collects the user's credentials directly instead of redirecting the user to the server. The app sends the collected credentials to the authorization server for validation as part of its request for the access token. This grant method is discouraged because it exposes the user's credentials directly to the application.
- **Client Credential Grant**: used when an app makes an API request to access resources that the application itself owns. The application uses the client credential grant and authenticates to the authorization server with its own credentials to obtain the access token. It is used by clients to access resources on themselves rather than to access a user's resources
