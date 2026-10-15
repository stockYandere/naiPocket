plugins {
    id("com.android.application")
}

android {
    namespace = "com.example.novelaiaccount"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.example.novelaiaccount"
        minSdk = 23
        targetSdk = 36
    versionCode = 91
    versionName = "0.11.39"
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
