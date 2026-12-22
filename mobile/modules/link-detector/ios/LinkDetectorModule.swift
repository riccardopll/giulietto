import ExpoModulesCore
import UIKit

public class LinkDetectorModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LinkDetector")

    AsyncFunction("hasLinkAsync") { () async -> Bool in
      if UIPasteboard.general.hasURLs { return true }
      guard UIPasteboard.general.hasStrings else { return false }
      let wanted: Set<PartialKeyPath<UIPasteboard.DetectedValues>> = [\.links, \.probableWebURL]
      let found = try? await UIPasteboard.general.detectedPatterns(for: wanted)
      return found?.isEmpty == false
    }
  }
}
