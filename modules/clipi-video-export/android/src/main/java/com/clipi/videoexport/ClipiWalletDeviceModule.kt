package com.clipi.videoexport

import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import java.util.UUID

class ClipiWalletDeviceModule : Module() {
  private val prefix = "clipi.wallet."
  private fun store() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
  private fun prefs() = requireNotNull(appContext.reactContext).getSharedPreferences("clipi.wallet", 0)
  private fun encoded(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)
  private fun alias(id: String): String {
    require(Regex("[a-f0-9-]{36}").matches(id))
    return prefix + id
  }

  override fun definition() = ModuleDefinition {
    Name("ClipiWalletDevice")

    AsyncFunction("createKey") { kind: String ->
      check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
      val context = requireNotNull(appContext.reactContext)
      val biometric = kind == "biometric"
      require(biometric || kind == "credential")
      val allowed = if (biometric) BiometricManager.Authenticators.BIOMETRIC_STRONG else BiometricManager.Authenticators.DEVICE_CREDENTIAL
      check(BiometricManager.from(context).canAuthenticate(allowed) == BiometricManager.BIOMETRIC_SUCCESS)
      val type = if (biometric) KeyProperties.AUTH_BIOMETRIC_STRONG else KeyProperties.AUTH_DEVICE_CREDENTIAL
      val id = UUID.randomUUID().toString()
      val generator = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore")
      generator.initialize(KeyGenParameterSpec.Builder(alias(id), KeyProperties.PURPOSE_SIGN)
        .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
        .setDigests(KeyProperties.DIGEST_SHA256)
        .setUserAuthenticationRequired(true)
        .setUserAuthenticationParameters(0, type)
        .setInvalidatedByBiometricEnrollment(biometric)
        .build())
      val pair = generator.generateKeyPair()
      check(prefs().edit().putString("kind." + id, kind).commit())
      mapOf("id" to id, "publicKey" to encoded(pair.public.encoded))
    }

    AsyncFunction("getKey") { uid: String ->
      prefs().getString("active." + uid, null)
    }

    AsyncFunction("activateKey") { uid: String, id: String ->
      check(store().containsAlias(alias(id)))
      val old = prefs().getString("active." + uid, null)
      check(prefs().edit().putString("active." + uid, id).commit())
      if (old != null && old != id) {
        runCatching { store().deleteEntry(alias(old)) }
        prefs().edit().remove("kind." + old).remove("failures." + old).remove("disabled." + old).apply()
      }
    }

    AsyncFunction("sign") { id: String, challenge: String, promise: Promise ->
      authenticate(id, challenge, false, promise)
    }

    AsyncFunction("signWithWalletLimit") { id: String, challenge: String, promise: Promise ->
      authenticate(id, challenge, true, promise)
    }
  }

  private fun authenticate(id: String, challenge: String, enforceLimit: Boolean, promise: Promise) {
    try {
      val preferences = prefs()
      val disabled = "disabled." + id
      val failures = "failures." + id
      if (preferences.getBoolean(disabled, false)) {
        promise.reject("WALLET_DEVICE_LOCKOUT", "Wallet device authentication disabled", null)
        return
      }
      val activity = appContext.currentActivity as? FragmentActivity ?: error("Wallet authentication unavailable")
      val signature = Signature.getInstance("SHA256withECDSA")
      val entry = store().getEntry(alias(id), null) as KeyStore.PrivateKeyEntry
      signature.initSign(entry.privateKey)
      val biometric = preferences.getString("kind." + id, null) == "biometric"
      val allowed = if (biometric) BiometricManager.Authenticators.BIOMETRIC_STRONG else BiometricManager.Authenticators.DEVICE_CREDENTIAL
      activity.runOnUiThread {
        runCatching {
          lateinit var prompt: BiometricPrompt
          var finished = false
          fun disableDevice() {
            finished = true
            val persisted = preferences.edit().putBoolean(disabled, true).commit()
            if (!persisted) runCatching { store().deleteEntry(alias(id)) }
            promise.reject("WALLET_DEVICE_LOCKOUT", "Wallet device authentication disabled", null)
            prompt.cancelAuthentication()
          }
          prompt = BiometricPrompt(activity, ContextCompat.getMainExecutor(activity),
            object : BiometricPrompt.AuthenticationCallback() {
              override fun onAuthenticationFailed() {
                if (!enforceLimit || !biometric || finished) return
                val failed = preferences.getInt(failures, 0) + 1
                if (failed >= 3) {
                  disableDevice()
                } else if (!preferences.edit().putInt(failures, failed).commit()) {
                  disableDevice()
                }
              }

              override fun onAuthenticationError(code: Int, message: CharSequence) {
                if (finished) return
                if (enforceLimit && (code == BiometricPrompt.ERROR_LOCKOUT || code == BiometricPrompt.ERROR_LOCKOUT_PERMANENT)) {
                  disableDevice()
                  return
                }
                finished = true
                promise.reject("WALLET_AUTH", "Wallet device authentication stopped", null)
              }

              override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                if (finished) return
                finished = true
                try {
                  val confirmed = requireNotNull(result.cryptoObject?.signature)
                  confirmed.update(challenge.toByteArray(Charsets.UTF_8))
                  val proof = confirmed.sign()
                  if (enforceLimit) check(preferences.edit().remove(failures).commit())
                  promise.resolve(encoded(proof))
                } catch (error: Exception) {
                  promise.reject("WALLET_SIGNATURE", "Wallet signature failed", error)
                }
              }
            })
          val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("Clipi Wallet")
            .setAllowedAuthenticators(allowed)
          if (biometric) info.setNegativeButtonText("إلغاء")
          prompt.authenticate(info.build(), BiometricPrompt.CryptoObject(signature))
        }.onFailure { promise.reject("WALLET_AUTH", "Wallet authentication unavailable", it) }
      }
    } catch (error: Exception) {
      promise.reject("WALLET_KEY", "Wallet key unavailable", error)
    }
  }
}
