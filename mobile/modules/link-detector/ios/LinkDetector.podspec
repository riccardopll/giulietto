Pod::Spec.new do |s|
  s.name = 'LinkDetector'
  s.version = '1.0.0'
  s.summary = 'Tells whether the clipboard holds a link without reading it'
  s.license = 'Apache-2.0'
  s.author = 'Giulietto'
  s.homepage = 'https://giulietto.online'
  s.platforms = { :ios => '16.4' }
  s.source = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
