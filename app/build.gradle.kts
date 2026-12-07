plugins {
    id("com.android.application")
}

android {
    namespace = "com.example.novelaiaccount"
    compileSdk = 36

    defaultConfig {
        // Separate app from the Java build so both can be installed side by side.
        applicationId = "com.example.novelaiaccount.r"
        minSdk = 23
        targetSdk = 36
    versionCode = 104
    versionName = "0.11.52(R)"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
