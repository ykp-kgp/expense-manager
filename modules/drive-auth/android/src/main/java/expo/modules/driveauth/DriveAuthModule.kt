package expo.modules.driveauth

import android.content.Intent
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.ClearTokenRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Scope
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val REQUEST_CODE = 48213

/**
 * Google's AuthorizationClient. Play services identifies the app by package name
 * and signing certificate, so there is no client ID or redirect URI, and it
 * keeps the grant itself, so the app never holds a refresh token.
 */
class DriveAuthModule : Module() {
  private var pending: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("DriveAuth")

    // Resolves to an access token, or null if consent was cancelled. With
    // `interactive` false it also resolves to null rather than showing UI.
    AsyncFunction("authorize") { scope: String, interactive: Boolean, promise: Promise ->
      val activity = appContext.throwingActivity
      val request = AuthorizationRequest.builder().setRequestedScopes(listOf(Scope(scope))).build()
      Identity.getAuthorizationClient(activity).authorize(request)
        .addOnSuccessListener { result ->
          val consent = result.pendingIntent
          when {
            !result.hasResolution() || consent == null -> promise.resolve(result.accessToken)
            !interactive -> promise.resolve(null)
            pending != null -> promise.reject(DriveAuthException("Google sign-in is already open.", null))
            else -> {
              pending = promise
              try {
                activity.startIntentSenderForResult(consent.intentSender, REQUEST_CODE, null, 0, 0, 0)
              } catch (e: Exception) {
                pending = null
                promise.reject(DriveAuthException("Could not open Google sign-in.", e))
              }
            }
          }
        }
        .addOnFailureListener { promise.reject(failure(it)) }
    }

    // Drops a rejected token from the Play services cache.
    AsyncFunction("clearToken") { token: String, promise: Promise ->
      val request = ClearTokenRequest.builder().setToken(token).build()
      Identity.getAuthorizationClient(appContext.throwingActivity).clearToken(request)
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { promise.reject(failure(it)) }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode == REQUEST_CODE) finishConsent(payload.data)
    }
  }

  private fun finishConsent(data: Intent?) {
    val promise = pending ?: return
    pending = null
    if (data == null) {
      promise.resolve(null)
      return
    }
    try {
      val client = Identity.getAuthorizationClient(appContext.throwingActivity)
      promise.resolve(client.getAuthorizationResultFromIntent(data).accessToken)
    } catch (e: ApiException) {
      if (e.statusCode == CommonStatusCodes.CANCELED) promise.resolve(null) else promise.reject(failure(e))
    } catch (e: Exception) {
      promise.reject(failure(e))
    }
  }

  private fun failure(e: Exception): CodedException {
    val code = (e as? ApiException)?.let { " (code ${it.statusCode})" } ?: ""
    return DriveAuthException("Google sign-in failed$code.", e)
  }
}

private class DriveAuthException(message: String, cause: Throwable?) : CodedException(message, cause)
