const multer = require('multer')
const vfecha = DATE_SUB(NOW(), INTERVAL 6 HOUR);
const storage = multer.diskStorage({
    destination: (req, file, cb)=>{
        cb(null, 'uploads')
    },
    filename: (req, file, cb)=>{
        console.log(file)
        cb(null, file.fieldname + '-' + Date.vfecha)
    }
});

const upload = multer({storage: storage});

exports.upload = upload.single('myFile');




