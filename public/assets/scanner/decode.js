// ZXing stays off the UI thread. Only local pixel data enters this worker.
importScripts('./zxing.min.js')
const {BarcodeFormat: F, DecodeHintType: H, MultiFormatReader, RGBLuminanceSource, BinaryBitmap, HybridBinarizer} = self.ZXing
const formats=[F.QR_CODE,F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E,F.CODE_128,F.CODE_39,F.ITF,F.DATA_MATRIX]
const reader=new MultiFormatReader()
reader.setHints(new Map([[H.POSSIBLE_FORMATS,formats],[H.TRY_HARDER,true]]))

function decode(luma,w,h){
    const source=new RGBLuminanceSource(luma,w,h)
    try {
        const r=reader.decodeWithState(new BinaryBitmap(new HybridBinarizer(source)))
        return {value:r.getText(),format:F[r.getBarcodeFormat()]}
    } catch {
        return null
    } finally {
        reader.reset()
    }
}

self.onmessage=({data:{width:w,height:h,rgba,live}})=>{
    const pixels=new Uint8ClampedArray(rgba)
    const luma=new Uint8ClampedArray(w*h)
    for(let i=0,j=0;i<luma.length;i++,j+=4)luma[i]=(pixels[j]+2*pixels[j+1]+pixels[j+2])>>2
    let result=decode(luma,w,h)
    if(!result && !live){
        // Rotated photos of linear barcodes need a horizontal scan line.
        const rotated=new Uint8ClampedArray(w*h)
        for(let y=0;y<h;y++)for(let x=0;x<w;x++)rotated[x*h+h-y-1]=luma[y*w+x]
        result=decode(rotated,h,w)
        if(!result){
            for(let i=0;i<luma.length;i++)luma[i]=255-luma[i]
            result=decode(luma,w,h)
        }
    }
    postMessage(result)
}
