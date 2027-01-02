plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "kr.onjigi.radio"
    compileSdk = 36
    defaultConfig { applicationId = "kr.onjigi.radio"; minSdk = 26; targetSdk = 35; versionCode = 5; versionName = "0.5"; ndk { abiFilters += if (project.hasProperty("emu")) listOf("x86_64") else listOf("arm64-v8a", "armeabi-v7a") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    packaging { resources.excludes += "META-INF/*" }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
dependencies {
    // 소리 나오는 곳은 휴대폰에 맡기므로 audioswitch는 쓰지 않는다
    implementation("io.livekit:livekit-android:2.32.0") { exclude(module = "audioswitch") }
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
    implementation("androidx.core:core-ktx:1.15.0")
    testImplementation("junit:junit:4.13.2")
}
