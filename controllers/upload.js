const multer = require('multer')

const storage = multer.diskStorage({
    destination: (req, file, cb)=>{
        cb(null, 'uploads')
    },
    filename: (req, file, cb)=>{
        console.log(file)
        cb(null, file.fieldname + '-' + Date.now())
    }
});

const upload = multer({storage: storage});

exports.upload = upload.single('myFile');




