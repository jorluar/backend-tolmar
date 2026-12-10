'use strict'

const jwt = require('jwt-simple')
const moment = require('moment')

exports.createToken = (user) =>{
    const payload = {
        sub: user.fcus_id,
        fcus_nombre: user.fcus_nombre,
        fcus_estado: user.fcus_estado,
        fcus_icon: user.fcus_icon,
        sucrs: user.sucursal,
        nsucr: user.nsucursal,
        iat: moment().unix(), // fecha de creacion de token
        exp: moment().add(1, 'days').unix // fecha de expiracion de token
    }
    return jwt.encode(payload, 'secret-key-to-generate-the-token-2024')
}  