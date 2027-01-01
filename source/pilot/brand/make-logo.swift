// Draws the APEX lockup as outlined vectors (no font needed to view it) and
// renders the PNGs from the SVG. Run in this folder: swift make-logo.swift
// Text: Roboto (Apache-2.0), thickened with a same-colour stroke.
import AppKit
import CoreText

func font(_ file: String, _ size: CGFloat) -> CTFont {
  let url = URL(fileURLWithPath: NSHomeDirectory() + "/Library/Fonts/\(file).ttf")
  let d = (CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as! [CTFontDescriptor])[0]
  return CTFontCreateWithFontDescriptor(d, size, nil)
}

func num(_ v: CGFloat) -> String { String(format: "%.1f", v) }

/// One line of text whose ink runs from x0 to x1 and whose capitals run from top to base.
func line(_ text: String, _ file: String, x0: CGFloat, x1: CGFloat, top: CGFloat, base: CGFloat,
          weight: CGFloat, colour: String) -> String {
  let cap = base - top - weight
  let f = font(file, cap / CTFontGetCapHeight(font(file, 1)))
  let attr = NSAttributedString(string: text, attributes: [.init(kCTFontAttributeName as String): f])
  var glyphs: [(CGPath?, CGFloat)] = []
  for run in CTLineGetGlyphRuns(CTLineCreateWithAttributedString(attr)) as! [CTRun] {
    for i in 0..<CTRunGetGlyphCount(run) {
      var g = CGGlyph(); var p = CGPoint()
      CTRunGetGlyphs(run, CFRange(location: i, length: 1), &g)
      CTRunGetPositions(run, CFRange(location: i, length: 1), &p)
      glyphs.append((CTFontCreatePathForGlyph(f, g, nil), p.x))
    }
  }
  func build(_ track: CGFloat) -> CGPath {
    let all = CGMutablePath()
    for (i, (path, x)) in glyphs.enumerated() {
      if let path { all.addPath(path, transform: CGAffineTransform(a: 1, b: 0, c: 0, d: -1, tx: x + CGFloat(i) * track, ty: 0)) }
    }
    return all
  }
  let natural = build(0).boundingBoxOfPath
  let track = (x1 - x0 - weight - natural.width) / CGFloat(glyphs.count - 1)
  let path = build(track)
  let dx = x0 + weight / 2 - path.boundingBoxOfPath.minX
  let dy = base - weight / 2
  var d = ""
  path.applyWithBlock { e in
    let p = e.pointee.points
    func pt(_ i: Int) -> String { "\(num(p[i].x + dx)) \(num(p[i].y + dy))" }
    switch e.pointee.type {
    case .moveToPoint: d += "M\(pt(0))"
    case .addLineToPoint: d += "L\(pt(0))"
    case .addQuadCurveToPoint: d += "Q\(pt(0)) \(pt(1))"
    case .addCurveToPoint: d += "C\(pt(0)) \(pt(1)) \(pt(2))"
    case .closeSubpath: d += "Z"
    @unknown default: break
    }
  }
  return "<path d=\"\(d)\" fill=\"\(colour)\" stroke=\"\(colour)\" stroke-width=\"\(num(weight))\" stroke-linejoin=\"miter\" stroke-miterlimit=\"3\"/>"
}

// Measurements are taken from the app's lockup, enlarged eight times.
let lockup = [
  // The bolt path is the one in src/components/Brand.tsx.
  "<path transform=\"translate(117.4 67.8) scale(2.852 2.774)\" d=\"M57 8L23 56H46L40 92L77 41H53Z\" fill=\"#c8f135\"/>",
  // APEX is drawn by hand, upright, then slanted. Thickening a font filled in the A.
  "<path transform=\"matrix(1 0 -0.2 1 63.2 0)\" fill=\"#ffffff\" fill-rule=\"evenodd\" d=\""
    + "M422 316L487 110H566L624 316H556L548 275H492L478 316Z M500 232H551L526 158Z"
    + "M657 316V110H756C804 110 826 138 820 176C813 224 778 250 728 250H723V316Z M723 152V208H732C752 208 763 198 766 179C769 161 761 152 744 152Z"
    + "M862 316V110H1016V158H928V189H998V234H928V266H1010V316Z"
    + "M1048 110H1119L1139 162L1170 110H1240L1177 212L1229 316H1158L1140 266L1107 316H1036L1104 213Z"
    + "\"/>",
  line("POWERED BY POWER ATHLETE OS", "Roboto-Medium", x0: 109, x1: 1270, top: 386, base: 430, weight: 2.4, colour: "#bcc0c9"),
  line("Train on your biology.", "Roboto-Medium", x0: 145, x1: 1240, top: 531, base: 608, weight: 3.5, colour: "#cdd0d7"),
].joined(separator: "\n")

func svg(_ view: String, _ w: Int, _ h: Int, _ body: String) -> String {
  "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"\(view)\" width=\"\(w)\" height=\"\(h)\">\n\(body)\n</svg>\n"
}

func write(_ name: String, _ text: String, _ w: Int, _ h: Int) {
  try! text.write(toFile: "\(name).svg", atomically: true, encoding: .utf8)
  let image = NSImage(contentsOfFile: "\(name).svg")!
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8,
    samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  image.draw(in: NSRect(x: 0, y: 0, width: w, height: h))
  NSGraphicsContext.current!.flushGraphics()
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(name).png"))
  print(name, w, h, "corner alpha", rep.colorAt(x: 0, y: 0)!.alphaComponent)
}

// Transparent lockup.
write("apex-logo", svg("68 50 1244 616", 4976, 2464, lockup), 4976, 2464)
// 16:9 video background: logo top left, leaving the middle free for the coach.
write("apex-background", svg("0 0 1920 1080", 1920, 1080,
  "<rect width=\"1920\" height=\"1080\" fill=\"#1a1f2e\"/>\n<g transform=\"translate(50 40) scale(0.4)\">\n\(lockup)\n</g>"), 3840, 2160)

// The insides of the A and the P must be see-through.
let check = NSBitmapImageRep(data: try! Data(contentsOf: URL(fileURLWithPath: "apex-logo.png")))!
for (name, x, y) in [("inside A", 545.0, 210.0), ("inside P", 772.0, 180.0), ("A stem (solid)", 460.0, 300.0)] {
  print(name, "alpha", check.colorAt(x: Int((x - 68) * 4), y: Int((y - 50) * 4))!.alphaComponent)
}
