import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
}

// 서명 정보(업로드 키)는 keystore.properties에만 둔다. 이 파일과 키 파일은 Git에 올리지 않는다
val keystoreFile = rootProject.file("keystore.properties")
val keystore = Properties().apply { if (keystoreFile.exists()) keystoreFile.inputStream().use { load(it) } }
// 빌드가 되는지만 볼 때 쓰는 스위치: ./gradlew bundleRelease -PunsignedRelease=true (이 파일은 스토어에 올릴 수 없다)
val unsigned = providers.gradleProperty("unsignedRelease").orNull == "true"

android {
    namespace = "com.founderlkh.ink"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.founderlkh.ink"          // 스토어에 처음 올린 뒤에는 바꿀 수 없다
        minSdk = 26
        targetSdk = 36
        versionCode = (System.getenv("INK_VERSION_CODE") ?: "1").toInt()   // 올릴 때마다 커져야 한다. GitHub에서는 자동으로 넣는다
        versionName = "1.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        if (keystoreFile.exists()) create("release") {
            fun need(key: String) = keystore.getProperty(key)?.takeIf { it.isNotBlank() } ?: throw GradleException("keystore.properties에 $key 값이 없습니다. keystore.properties.example을 보고 채워 주세요.")
            storeFile = rootProject.file(need("storeFile")).also { if (!it.exists()) throw GradleException("키 파일을 찾지 못했습니다: ${it.path}") }
            storePassword = need("storePassword")
            keyAlias = need("keyAlias")
            keyPassword = need("keyPassword")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { viewBinding = true; buildConfig = true }
    bundle { language { enableSplit = false } }       // 앱 안에서 언어를 바꿀 수 있게 16개 언어를 모두 넣는다
    lint { warningsAsErrors = false; abortOnError = true; disable += setOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion") }
}

// 서명 정보 없이 릴리스를 만들면 바로 멈추고 이유를 알려 준다
gradle.taskGraph.whenReady {
    if (!keystoreFile.exists() && !unsigned && allTasks.any { it.name == "bundleRelease" || it.name == "assembleRelease" })
        throw GradleException("서명 정보(keystore.properties)가 없습니다. docs/SIGNING.md대로 업로드 키를 만들어 주세요. 빌드만 확인하려면 -PunsignedRelease=true를 붙이세요.")
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.androidx.activity.ktx)
    implementation(libs.androidx.swiperefreshlayout)
    implementation(libs.androidx.core.splashscreen)
    implementation(libs.material)
    testImplementation(libs.junit)
}
