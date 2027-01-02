plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "kr.onjigi.radio"
    compileSdk = 36
    defaultConfig { applicationId = "kr.onjigi.radio"; minSdk = 26; targetSdk = 35; versionCode = 8; versionName = "0.8"; ndk { abiFilters += if (project.hasProperty("emu")) listOf("x86_64") else listOf("arm64-v8a", "armeabi-v7a") } }
    // radio = 온지기 1번(무전만). map = 온지기 2번(지도와 위치, 무전까지). 1번에는 지도로 가는 길이 아예 들어가지 않는다
    flavorDimensions += "kind"
    productFlavors {
        create("radio") { dimension = "kind" }
        create("map") { dimension = "kind"; applicationId = "kr.onjigi.map"; versionCode = 8; versionName = "0.8" }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    packaging { resources.excludes += "META-INF/*" }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
dependencies {
    // 소리 나오는 곳은 휴대폰에 맡기므로 audioswitch는 쓰지 않는다
    implementation("io.livekit:livekit-android:2.32.0") { exclude(module = "audioswitch") }
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
    implementation("androidx.core:core-ktx:1.15.0")
    "mapImplementation"("androidx.webkit:webkit:1.12.1")
    testImplementation("junit:junit:4.13.2")
}
