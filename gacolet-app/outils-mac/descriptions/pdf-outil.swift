// Outil PDF du Mac de l'agence (charte graphique, Matis 28/12/2026), compilé par worker.js au premier usage.
//   pdf-outil pages <fichier.pdf> <dossier> <pages max> <largeur>   → page01.png… (fond blanc), écrit le nombre de pages lues
//   pdf-outil logo <fichier.pdf> <page> <x> <y> <l> <h> <sortie.png>  → zone (fractions de la page, depuis le coin haut gauche)
//      rendue en haute définition, fond transparent quand le PDF n'en a pas, bords vides retirés
import Foundation
import PDFKit
import AppKit
import UniformTypeIdentifiers

func rendu(_ page: PDFPage, largeur: CGFloat, fond: Bool) -> CGImage? {
    let b = page.bounds(for: .cropBox)
    let tourne = page.rotation % 180 != 0
    let w0 = tourne ? b.height : b.width, h0 = tourne ? b.width : b.height
    let s = largeur / max(w0, 1)
    let W = max(Int(w0 * s), 1), H = max(Int(h0 * s), 1)
    guard let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0,
                              space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    if fond { ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H)) }
    ctx.scaleBy(x: s, y: s)
    page.draw(with: .cropBox, to: ctx)
    return ctx.makeImage()
}

func ecrire(_ im: CGImage, _ chemin: String) -> Bool {
    guard let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: chemin) as CFURL, UTType.png.identifier as CFString, 1, nil) else { return false }
    CGImageDestinationAddImage(d, im, nil)
    return CGImageDestinationFinalize(d)
}

/// Retire les bords de la couleur du coin (ou transparents), avec une petite marge.
func rogner(_ im: CGImage) -> CGImage {
    let W = im.width, H = im.height
    guard let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4,
                              space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue),
          let p = ctx.data?.assumingMemoryBound(to: UInt8.self) else { return im }
    ctx.draw(im, in: CGRect(x: 0, y: 0, width: W, height: H))
    let ref = (Int(p[0]), Int(p[1]), Int(p[2]), Int(p[3]))
    func vide(_ x: Int, _ y: Int) -> Bool {
        let i = (y * W + x) * 4
        if ref.3 < 8 { return p[i + 3] < 8 }
        return abs(Int(p[i]) - ref.0) < 14 && abs(Int(p[i + 1]) - ref.1) < 14 && abs(Int(p[i + 2]) - ref.2) < 14 && abs(Int(p[i + 3]) - ref.3) < 14
    }
    var x0 = W, y0 = H, x1 = -1, y1 = -1
    for y in 0..<H { for x in 0..<W where !vide(x, y) { if x < x0 { x0 = x }; if x > x1 { x1 = x }; if y < y0 { y0 = y }; if y > y1 { y1 = y } } }
    guard x1 >= x0, y1 >= y0 else { return im }
    let m = max(Int(Double(max(x1 - x0, y1 - y0)) * 0.03), 4)
    let r = CGRect(x: max(x0 - m, 0), y: max(y0 - m, 0), width: min(x1 + m, W - 1) - max(x0 - m, 0) + 1, height: min(y1 + m, H - 1) - max(y0 - m, 0) + 1)
    return ctx.makeImage()?.cropping(to: r) ?? im
}

let a = CommandLine.arguments
guard a.count >= 3, let doc = PDFDocument(url: URL(fileURLWithPath: a[2])) else { FileHandle.standardError.write("PDF illisible\n".data(using: .utf8)!); exit(1) }

if a[1] == "pages", a.count >= 6 {
    let n = min(doc.pageCount, Int(a[4]) ?? 24), larg = CGFloat(Double(a[5]) ?? 1400)
    var faites = 0
    for i in 0..<n {
        guard let pg = doc.page(at: i), let im = rendu(pg, largeur: larg, fond: true) else { continue }
        if ecrire(im, a[3] + "/" + String(format: "page%02d.png", i + 1)) { faites += 1 }
    }
    print(faites, doc.pageCount)
} else if a[1] == "logo", a.count >= 9, let n = Int(a[3]), let pg = doc.page(at: n - 1) {
    let v = a[4...7].map { min(max(Double($0) ?? 0, 0), 1) }
    // Haute définition : 3600 px de large pour la page entière, la zone garde au moins 1200 px
    let larg = CGFloat(max(3600, 1200 / max(v[2], 0.05)))
    guard let im = rendu(pg, largeur: min(larg, 12000), fond: false) else { exit(1) }
    let W = Double(im.width), H = Double(im.height)
    // Marge de 1 % autour de la zone donnée (3 % prenait le texte voisin), le rognage retire ensuite le vide
    let mx = 0.01, x = max(v[0] - mx, 0), y = max(v[1] - mx, 0), l = min(v[2] + 2 * mx, 1 - x), h = min(v[3] + 2 * mx, 1 - y)
    guard let zone = im.cropping(to: CGRect(x: x * W, y: y * H, width: l * W, height: h * H)) else { exit(1) }
    exit(ecrire(rogner(zone), a[8]) ? 0 : 1)
} else { FileHandle.standardError.write("usage : pages | logo\n".data(using: .utf8)!); exit(2) }
