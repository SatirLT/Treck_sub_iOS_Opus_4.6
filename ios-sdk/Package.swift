// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "TreckSubscriptions",
    platforms: [
        .iOS(.v15),
        .macOS(.v12)
    ],
    products: [
        .library(
            name: "TreckSubscriptions",
            targets: ["TreckSubscriptions"]
        ),
    ],
    targets: [
        .target(
            name: "TreckSubscriptions",
            path: "Sources/TreckSubscriptions"
        ),
        .testTarget(
            name: "TreckSubscriptionsTests",
            dependencies: ["TreckSubscriptions"],
            path: "Tests/TreckSubscriptionsTests"
        ),
    ]
)
