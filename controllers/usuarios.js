'use strict'
const fs = require('node:fs')
const path = require('path')
const validator = require('validator')
const nodemailer = require('nodemailer')
const jwt = require('../services/jwt')
const bcrypt = require('bcrypt')
const saltRounds = 10;
const mysqlConnection = require('../database/db.js');

require('dotenv').config()

var transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL,
        pass: process.env.PASSWORD
    }
});

const controller = {
    save: (req, res) => {
		//-- Recoger los parámetros de la petición 
		var params = req.body;

		//-- Validar los datos
		try{
            var validate_nombre = !validator.isEmpty(params.fcus_nombre);
            var validate_correo = !validator.isEmpty(params.fcus_correo);
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        //--Validación de datos--//
		if(validate_nombre && validate_correo){
            //-- Crear objeto de usuario
            const {fcus_nombre, fcus_correo, fcus_estado, fcem_id, usuario} = params;
            const query = `
                INSERT INTO fc_usuarios (fcus_nombre, fcus_contrasena, fcus_icon, fcus_correo, fcus_estado, fcus_valid_contrasena, fcus_fecha_crea, fcus_usuario_crea, fcus_fecha_mod, fcus_usuario_mod, fcem_id) VALUES (?, '123456', 'avatar.jpg', ?, ?, 0, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
            `;
            //--Comprobar si nuevo usuario existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_usuarios WHERE fcus_nombre = '"+params.fcus_nombre+"';", (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar usuario específico!"
                    })  
                }
                if (rows.length > 0) {
                    //-- Si existe
					return res.status(500).send({
						status: "Warning",
						message: "El usuario "+params.fcus_nombre+" ya está registrado!"
					})  
                }else{
                   //-- Si no existe
                    //--Registrar nuevo usuario--//
                    mysqlConnection.query(query, [fcus_nombre, fcus_correo, fcus_estado, usuario, usuario, fcem_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al registrar usuario!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            user: rows.insertId
                        });        
                    }); 
                }        
            })
		}else{
            return res.status(500).send({
                //--Validación de datos enviados incorrecta--//
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    update: (req, res) => {
		//--Recoger datos del usuario
		var params = req.body
       
        //-- Validar los datos
		try{
            var validate_nombre = !validator.isEmpty(params.fcus_nombre);
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
            //-- Crear objeto de usuario
            const {fcus_nombre, fcus_estado, fcus_porc_desc, fcus_id, usuario, chpassword, fcus_pass_actual, fcus_contrasena} = params;
            //--Verificar que existe id de usuario--
            mysqlConnection.query("SELECT fcus_contrasena vpass FROM fc_usuarios WHERE fcus_id = '"+fcus_id+"';", (err, rowsu)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar usuario específico!"
                    })  
                }
                if (rowsu.length > 0) {
                    //--Validar que nuevo nombre de usuario no exista en la BD
                    mysqlConnection.query("Select * From fc_usuarios Where fcus_nombre=? and fcus_id != ?", [fcus_nombre, fcus_id], (err, rowseus)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al crear contraseña a usuario nuevo!",
                                error: err
                            });  
                        }
                        if(rowseus.length > 0){
                            return res.status(200).send({
                                status: "Success",
                                type: "UserAsign"
                            });
                        }else{
                            let query = ``;
                            if(chpassword == 1){
                                let passdb = rowsu[0].vpass; //--contraseña encriptada en BD

                                //--Validar si contraseña original es igual a la que esta actualmente en la BD
                                bcrypt.compare(fcus_pass_actual, passdb, function(errc, check) {
                                    if(errc){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al comparar contraseña"
                                        });
                                    }
                                    if(check){
                                        //--Contraseña si cambio--//
                                        query = `
                                            UPDATE fc_usuarios SET fcus_nombre=?, fcus_contrasena=?, fcus_estado=?, fcus_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcus_usuario_mod=? WHERE fcus_id=?;
                                        `;
                                        //--Encriptar nueva contraseña
                                        bcrypt.hash(fcus_contrasena, saltRounds).then(function(hash) {
                                            //--Actualizar información del usuario--//
                                            mysqlConnection.query(query, [fcus_nombre, hash, fcus_estado, fcus_id, fcus_id], (err, rows)=>{
                                                if(err){
                                                    return res.status(500).send({
                                                        status: "Error",
                                                        message: "Error al crear contraseña a usuario nuevo!",
                                                        error: err
                                                    });  
                                                }
                                                return res.status(200).send({
                                                    status: "Success",
                                                    type: "Ok"
                                                });
                                            });
                                        });
                                    }else{
                                        return res.status(200).send({
                                            status: "Success",
                                            type: "Empty",
                                            message: "Contraseña actual no coincide con la contraseña guardada en la BD!"
                                        }) 
                                    }
                                });
                            }else{
                                //--Contraseña no cambio--//
                                query = `
                                    UPDATE fc_usuarios SET fcus_nombre=?, fcus_estado=?, fcus_porc_desc=?, fcus_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcus_usuario_mod=? WHERE fcus_id=?;
                                `;
                                //--Actualizar información del usuario--//
                                mysqlConnection.query(query, [fcus_nombre, fcus_estado, fcus_porc_desc, usuario, fcus_id], (err, rows)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al actualizar usuario!",
                                            error: err
                                        })  
                                    }
                                    return res.status(200).send({
                                        status: "Success",
                                        type: "Ok",
                                        user: rows
                                    });        
                                });
                            }
                        }
                    });
                }else{
                    return res.status(500).send({
                        //--Validación de datos enviados incorrecta--//
                        status: "Empty",
                        message: "No se encontró el ID del usuario!"
                    });
                }
            });
        }else{
            return res.status(500).send({
                //--Validación de datos enviados incorrecta--//
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			});
		}
	},
    login: (req, res) => {
		// Recoger los parametros de la petición
		var params = req.body;
        
		// Validar los datos
		try{
			var validate_nombre = !validator.isEmpty(params.fcus_nombre)
			var validate_contrasena = !validator.isEmpty(params.fcus_contrasena)
		}catch(err){
			return res.status(200).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}

		if(!validate_nombre && !validate_contrasena){
            //--Comprobar validación--//
			return res.status(200).send({
                status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			})
		}
    
		// Buscar usuario que coincidan con el nombre ingresado--//
        mysqlConnection.query("SELECT u.fcus_id, u.fcus_nombre, u.fcus_contrasena, u.fcus_icon, u.fcus_valid_contrasena vpass, u.fcus_codigo codepass, u.fcus_estado sts, u.fcem_id, e.fcpf_id idpf, e.fcem_nombre_completo nempleado, u.fcsu_id sucursal, s.fcsu_nombre nsucursal FROM fc_usuarios u Inner Join fc_empleados e On u.fcem_id=e.fcem_id Inner Join fc_sucursales s on u.fcsu_id=s.fcsu_id WHERE u.fcus_nombre = '"+params.fcus_nombre+"';", (err, user)=>{
            if(err){
                console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar usuario específico!"
                })  
            }
            
            //--Validar si encuentra usuario--
            if (user.length > 0) {
                //-- Si existe --//
                //--Validar si es primer inicio de sesión--
                let vpasw = user[0].vpass;
                let vidusr = user[0].fcus_id;
                let vcodigo = user[0].codepass;

                //--Validar estado del usuario--//
                let stsu = user[0].sts;
               
                if(stsu == 'Deshabilitado'){
                    return res.status(200).send({
                        status: "Success",
                        type: "Inactive"
                    });
                }else{
                    //--Validar primer inicio de sesión--//
                    if (vpasw == 0){
                        //--Si es primer inicio de sesión--//
                        if(params.fcus_nwcontrasena.length <= 0){
                            //--Aun no se cambia la contraseña inicial--//
                            return res.status(200).send({
                                status: "Success",
                                type: "FirstLog",
                                idusr: vidusr
                            });
                        }else{
                            const query = `
                                UPDATE fc_usuarios SET fcus_contrasena=?, fcus_valid_contrasena=1, fcus_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcus_id=?;
                            `;
                            //--Se cambia la contraseña de inicio, se procede a encriptar--
                            bcrypt.hash(params.fcus_nwcontrasena, saltRounds).then(function(hash) {
                                //--Actualizar información del usuario--//
                                mysqlConnection.query(query, [hash, vidusr], (err, rows)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al crear contraseña a usuario nuevo!",
                                            error: err
                                        });  
                                    }
                                    return res.status(200).send({
                                        status: "Success",
                                        type: "chPassw"
                                    });
                                });
                            });
                        }
                    }else{
                        //--Usuario ya ha modificado su contraseña--//
                        //--Validar si usuario tiene un codigo registrado para cambiar su contraseña*/
                        if(vcodigo || vcodigo.length > 0){
                            //--Existe codigo en la BD, validar si viene nueva contraseña
                            if(params.fcus_nwcontrasena || params.fcus_nwcontrasena.length > 0){
                                //--Viene nueva contraseña en post, se procede a comparar codigo enviado por usuario vs codigo registrado en BD
                                if(params.codigo == vcodigo){
                                    //--Codigo enviado por el usuario es correcto se procede a encriptar y actualizar la nueva contraseña
                                    const query = `
                                        UPDATE fc_usuarios SET fcus_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcus_contrasena=?, fcus_codigo='' WHERE fcus_id=?;
                                    `;
                                    bcrypt.hash(params.fcus_nwcontrasena, saltRounds).then(function(hash) {
                                        //--Actualizar información del usuario--//
                                        mysqlConnection.query(query, [hash, vidusr], (err, rows)=>{
                                            if(err){
                                                return res.status(500).send({
                                                    status: "Error",
                                                    message: "Error al crear contraseña a usuario nuevo!",
                                                    error: err
                                                });  
                                            }
                                            return res.status(200).send({
                                                status: "Success",
                                                type: "chPassw"
                                            });
                                        });
                                    });
                                }else{
                                    //--Codigo enviado por el usuario no es correcto
                                    return res.status(200).send({
                                        status: "Success",
                                        type: "badcode",
                                        message: "Codigo enviado no es correcto!"
                                    });
                                }

                            }else{
                                //--No viene nueva contraseña en el post, se envia estado para habilitar casilla de codigo
                                return res.status(200).send({
                                    status: "Success",
                                    type: "valcode"
                                });
                            }
                        }else{
                            //--Acceso normal, no se ha solicitado cambio de contraseña
                            let passdb = user[0].fcus_contrasena; //--Contraseña encriptada
                            //--Comparar contraseñas--
                            bcrypt.compare(params.fcus_contrasena, passdb, function(errc, check) {
                                if(errc){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al comparar contraseña"
                                    });
                                }
                                if(check){
                                    //--Consultar los permisos agregados al usuario--//
                                    mysqlConnection.query("SELECT p.fcpe_numero FROM fc_permisos p Inner Join fc_detalle_asig_permisos_usuarios s On p.fcpe_id=s.fcpe_id WHERE s.fcus_id = "+vidusr+" and s.fcpu_estado='Habilitado' order by p.fcpe_numero;", (errp, permiso)=>{
                                        if(errp){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al buscar usuario específico!"
                                            }); 
                                        }
                                        //console.log('data user: ' + JSON.stringify(user))
                                        //--Generar Token de jwt 
                                        //--Comprobar si llega parametro gettoken
                                        if(params.gettoken){
                                            return res.status(200).send({
                                                status: "Success",
                                                type: "Ok",
                                                message: "Login correcto!",
                                                token: jwt.createToken(user),
                                                usr: user,
                                                permiso: permiso
                                            });
                                        }else{
                                            return res.status(200).send({
                                                status: "Success",
                                                type: "Ok",
                                                message: "Login correcto!",
                                                user: user
                                            });
                                        }
                                    });
                                }else{
                                    //console.log('passw no coinciden')
                                    return res.status(200).send({
                                        status: "Success",
                                        type: "Npassword",
                                        message: "Contraseña no coincide!"
                                    });
                                }
                            });
                        }
                    }
                }
            }else{
                //-- No existe --//
                return res.status(200).send({
                    status: "Success",
                    type: "Empty",
                    message: "El usuario "+params.fcus_nombre+" no está registrado!"
                });
            }
        });
	},
    activusr: (req, res) => {
        // Recoger los parametros de la petición
		var params = req.body
        
        //-- Crear objeto de usuario
        const {correo, fcus_id} = params;
        
        //--Validar si correo coincide con el que esta actualmente registrado--//
        mysqlConnection.query("SELECT fcus_nombre usuario, fcus_correo correo FROM fc_usuarios WHERE fcus_id = "+fcus_id+";", (err, user)=>{
            if(err){
                console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar usuario específico!"
                })  
            }
            let uscorreo = user[0].correo;
            if(uscorreo != correo){
                return res.status(200).send({
                    status: "Unequal",
                    message: "Correo ingresado con coincide con el correo registrado del usuario!"
                });
            }else{
                let fecha = new Date(), cfecha='';
                let yy = fecha.getFullYear()
                let mm =  fecha.getMonth() + 1
                let dd = fecha.getDate()
                let hh = fecha.getHours()
                let min = fecha.getMinutes()
                let ss = fecha.getSeconds()
                let ms = fecha.getMilliseconds()

                let vm = mm < 10 ? '0'+mm : mm;
                let vd = dd < 10 ? '0'+dd : dd;

                cfecha = yy +'-'+vm+'-'+vd + ' '+hh+':'+min+':'+ss+':'+ms;

                const query = `
                    UPDATE fc_usuarios SET fcus_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcus_contrasena=?, fcus_valid_contrasena=1 WHERE fcus_id=?;
                `;
                bcrypt.hash(cfecha, saltRounds).then(function(hash) {
                    let nwpass = hash.substring(7, 17);
                    //--Actualizar información del usuario--//
                    mysqlConnection.query(query, [nwpass, fcus_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al activar usuario!",
                                error: err
                            });  
                        }
                        //--Enviar correo--//
                        var mailOptions = {
                            from: process.env.EMAIL,
                            to: uscorreo,
                            subject: ':.. SISTEMA TOLMAR - ACTIVACIÓN DE USUARIO .:',
                            html: "<p>Hola <b>"+user[0].usuario+"</b>, </p><p>Sus credeciales para acceder al sistema de facturación e inventario son las siguientes: </p><p><b>Usuario: </b>"+user[0].usuario+"</p><p><b>Contraseña: </b>"+nwpass+"</p><p><br><br>Puede acceder desde el siguiente enlace: <a href='https://192.168.1.100/appTOLMAR/'>Sistema TOLMAR</a></p><br><br><p><b>Nota:</b> Si desea modificar su usuario y/o contraseña puede hacerlo desde el sistema de facturación e inventario, <br> en la sección de su perfil de usuario.</p>"
                        };
                        //--Enviar correo--//
                        transporter.sendMail(mailOptions, function(error, info){
                            if(error){
                                console.log(error)
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al enviar correo al usuario para recuperar su contraseña!"
                                });  
                            }
                            //console.log('enviado: ' + info.response)
                            return res.status(200).send({
                                status: "Success",
                                type: "Ok",
                                message: info.response
                            }); 
                        });      
                    });
                });
            }
        });
    },
    forgpsw: (req, res) => {
        // Recoger los parametros de la petición
		var params = req.body
        // Buscar usuario que coincidan con el correo ingresado--//
        mysqlConnection.query("SELECT fcus_id, fcus_estado sts, fcus_valid_contrasena vpass, fcus_correo correo, fcus_nombre usuario, fcus_contrasena passw FROM fc_usuarios WHERE fcus_correo = '"+params.correo+"';", (err, user)=>{
            if(err){
                console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar usuario específico!"
                });  
            }
            //--Validar si encuentra usuario--
            if (user.length > 0) {
                //--Verificar si esta habilitado
                let stsu = user[0].sts;
                
                if(stsu == 'Habilitado'){
                    //--Validar si es primer inicio de sesión o no
                    let validpass = user[0].vpass;

                    if(validpass == 0){
                        //--No se ha logueado aun--//
                        let vidusr = user[0].fcus_id;

                        return res.status(200).send({
                            status: "Success",
                            type: "Firstlog",
                            idusr: vidusr
                        });
                    }else if(validpass == 1){
                        //--Usuario ya ha modificado su contraseña, se procede a crear una nueva contraseña--//
                        let fecha = new Date(), cfecha='';
                        let yy = fecha.getFullYear()
                        let mm =  fecha.getMonth() + 1
                        let dd = fecha.getDate()
                        let hh = fecha.getHours()
                        let min = fecha.getMinutes()
                        let ss = fecha.getSeconds()
                        let ms = fecha.getMilliseconds()

                        let vm = mm < 10 ? '0'+mm : mm;
                        let vd = dd < 10 ? '0'+dd : dd;

                        cfecha = yy +'-'+vm+'-'+vd + ' '+hh+':'+min+':'+ss+':'+ms;

                        const query = " UPDATE fc_usuarios SET fcus_codigo=?, fcus_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcus_correo=?;";
                       
                        bcrypt.hash(cfecha, saltRounds).then(function(hash) {
                            let nwpass = hash.substring(7, 17);
                            //--Actualizar información del usuario--//
                            mysqlConnection.query(query, [nwpass, params.correo], (err, rows)=>{
                                if(err){ 
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al activar usuario!",
                                        error: err
                                    });   
                                }
                                var mailOptions = {
                                    from: process.env.EMAIL,
                                    to: user[0].correo,
                                    subject: ':. SISTEMA TOLMAR - CAMBIO DE CONTRASEÑA .:',
                                    html: "<p>Hola <b>"+user[0].usuario+"</b>, </p><p>para poder acceder al sistema de facturación e inventario ingrese los siguientes datos: </p><p><b>Usuario: </b>"+user[0].usuario+"</p><p><b> Contraseña:</b> 123456 </p> <p>Luego hacer clic en <b>INGRESAR</b> Despues de unos segundos se le pedira un código de verificacion, entonces ingresa el siguiente: </p><p><b>Código: </b>"+nwpass+"</p><p>En la parte inferior aparecerá un casilla para que ingrese su nueva contraseña, cámbiela y anótela en un lugar seguro!</p>"
                                };
                                //--Enviar correo--//
                                transporter.sendMail(mailOptions, function(error, info){
                                    if(error){
                                        console.log(error)
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al enviar correo al usuario para recuperar su contraseña!"
                                        });  
                                    }
        
                                    return res.status(200).send({
                                        status: "Success",
                                        type: "Ok",
                                        message: info.response
                                    }); 
                                });
                            });
                        });
                    }else{
                        //** Se envió codigo de recuperación de contraseña */
                        return res.status(200).send({
                            status: "Success",
                            type: "CodeSend"
                        });
                    }
                }else{
                    return res.status(200).send({
                        status: "Success",
                        type: "Inactive"
                    }); 
                }
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }
        });
    },
    rspasscod: (req, res) => {
        // Recoger los parametros de la petición
		var params = req.body
        // Buscar usuario que coincidan con el correo y codigo ingresado --//
        mysqlConnection.query("SELECT fcus_id, fcus_estado sts, fcus_valid_contrasena vpass, fcus_correo correo, fcus_nombre usuario, fcus_contrasena passw FROM fc_usuarios WHERE fcus_correo = '"+params.correo+"' and fcus_estado=2 and fcus_contraseña="+params.codigo+";", (err, user)=>{
            if(err){
                console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar usuario específico!"
                });  
            }
            //--Validar si encuentra usuario--
            if (user.length > 0) {
                //--Verificar si esta habilitado
                let stsu = user[0].sts;
                
                if(stsu == 'Habilitado'){
                    //--Validar si es primer inicio de sesión o no
                    let validpass = user[0].vpass;

                    if(validpass == 0){
                        //--No se ha logueado aun--//
                        let vidusr = user[0].fcus_id;

                        return res.status(200).send({
                            status: "Success",
                            type: "Firstlog",
                            idusr: vidusr
                        });
                    }else if(validpass == 1){
                        //--Usuario ya ha modificado su contraseña, se procede a crear una nueva contraseña--//
                        let fecha = new Date(), cfecha='';
                        let yy = fecha.getFullYear()
                        let mm =  fecha.getMonth() + 1
                        let dd = fecha.getDate()
                        let hh = fecha.getHours()
                        let min = fecha.getMinutes()
                        let ss = fecha.getSeconds()
                        let ms = fecha.getMilliseconds()

                        let vm = mm < 10 ? '0'+mm : mm;
                        let vd = dd < 10 ? '0'+dd : dd;

                        cfecha = yy +'-'+vm+'-'+vd + ' '+hh+':'+min+':'+ss+':'+ms;

                        const query = " UPDATE fc_usuarios SET fcus_contrasena=?, fcus_valid_contrasena=2, fcus_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcus_correo=?;";
                       
                        bcrypt.hash(cfecha, saltRounds).then(function(hash) {
                            let nwpass = hash.substring(7, 17);
                            //--Actualizar información del usuario--//
                            mysqlConnection.query(query, [nwpass, params.correo], (err, rows)=>{
                                if(err){ 
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al activar usuario!",
                                        error: err
                                    });  
                                }
                                var mailOptions = {
                                    from: process.env.EMAIL,
                                    to: user[0].correo,
                                    subject: ':. SISTEMA TOLMAR - CAMBIO DE CONTRASEÑA .:',
                                    html: "<p>Hola <b>"+user[0].usuario+"</b>, </p><p>para poder acceder al sistema de facturación e inventario ingrese su </p><p><b>Usuario: </b>"+user[0].usuario+"</p><p><b> y el código: </b>"+nwpass+"</p><p><br><br>Después cree su nueva contraseña y anótela en un lugar seguro!</p>"
                                };
                                //--Enviar correo--//
                                transporter.sendMail(mailOptions, function(error, info){
                                    if(error){
                                        console.log(error)
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al enviar correo al usuario para recuperar su contraseña!"
                                        });  
                                    }
        
                                    return res.status(200).send({
                                        status: "Success",
                                        type: "Ok",
                                        message: info.response
                                    }); 
                                });
                            });
                        });
                    }else{
                        //** Se envió codigo de recuperación de contraseña */
                        return res.status(200).send({
                            status: "Success",
                            type: "CodeSend"
                        });
                    }
                }else{
                    return res.status(200).send({
                        status: "Success",
                        type: "Inactive"
                    }); 
                }
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }
        });
    },
    upimg: (req, res) => {       
        let idusuario  = req.body._id;
        let idImage    = req.body._ide;
        let fileImage  = req.files['imagePerfil'];
        
        //--Cambiar nombre de imagen subida al servidor con el numero de identidad del usuario--//
        let nwname = saveImage(idImage, fileImage)

         mysqlConnection.query('Update fc_usuarios Set fcus_icon=?, fcus_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcus_id=?;',[nwname, idusuario], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar imagen de perfil.",
                    error: err
                })  
            }   
            return res.status(200).send({
                status: "Success",
                message: "Se actualizó la imagen de perfil correctamente!"
            });
        });
    },
    usradmin: (req, res) => {
		// Recoger los parametros de la petición
		var params = req.body;
        //-- Crear objeto de usuario
        const {usuario, clave} = params;
        const query = `
            SELECT u.fcus_contrasena passw, r.fcrl_id idrol FROM fc_usuarios u Inner Join fc_empleados e On u.fcem_id=e.fcem_id Inner Join 
            fc_perfiles p On e.fcpf_id=p.fcpf_id Inner Join fc_roles r On p.fcrl_id=r.fcrl_id WHERE u.fcus_nombre=? and u.fcus_estado='Habilitado'
        `;
        //--Buscar si existe nombre de usuario ingresado--//
        mysqlConnection.query(query, [usuario], (err, rowu)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar usuario específico!"
                });  
            }
            if(rowu.length > 0){
                let vrol = rowu[0].idrol;
                if(vrol == 1){
                    //--Rol si es administrador--
                    let passdb = rowu[0].passw;
                    //-- comparar contraseña ingresada--//
                    bcrypt.compare(clave, passdb, (errc, check) => {
                        if(errc){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al comparar contraseña"
                            });
                        }
                        if(check){
                            return res.status(200).send({
                                status: "Success",
                                type: "Ok"
                            });
                        }else{
                            //--constraseñas no coinciden--
                            return res.status(200).send({
                                status: "Success",
                                type: "Npassword"
                            });
                        }
                    }); 
                }else{
                    //--Rol no es administrador--
                    return res.status(200).send({
                        status: "Success",
                        type: "nRol"
                    });
                }
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }  
        });
    },
    show: (req, res) => { 
        let idus = req.params.id;

		mysqlConnection.query("SELECT u.*, e.fcem_nombre_completo nombre, e.fcpf_id idperf FROM fc_usuarios u Inner Join fc_empleados e On u.fcem_id=e.fcem_id WHERE u.fcus_id="+idus, (err, rowu)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar usuario específico!"
                });  
            }
            if(rowu.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    user: rowu
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }        
        });
    },
    showsl: (req, res) => {
		mysqlConnection.query("Select u.fcus_id idUser, e.fcem_nombre_completo nombre From fc_usuarios u inner join fc_empleados e on u.fcem_id=e.fcem_id where u.fcus_estado ='Habilitado' order by e.fcem_nombre_completo", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar usuarios!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                users: rows
            });        
        })
    },
    showt: (req, res) => {
        //--Usuarios por tipo de perfil
        let tipous = req.params.tp, uquery='';
        if(tipous == 12){
            //--Asesores de venta--
            uquery="SELECT u.fcus_id id, e.fcem_nombre_completo nombre FROM fc_empleados As e INNER JOIN fc_perfiles AS p ON (e.fcpf_id = p.fcpf_id) Inner Join fc_usuarios u On u.fcem_id=e.fcem_id Where u.fcus_estado='Habilitado' and e.fcpf_id In (1,2,3,6,12) ORDER BY u.fcus_nombre;"
        }else if(tipous == 13){
            //--Asesores de caja--
            uquery="SELECT u.fcus_id id, e.fcem_nombre_completo nombre FROM fc_empleados As e INNER JOIN fc_perfiles As p ON (e.fcpf_id = p.fcpf_id) Inner Join fc_usuarios u On u.fcem_id=e.fcem_id Where u.fcus_estado='Habilitado' and e.fcpf_id = 13 ORDER BY u.fcus_nombre;"
        }else if(tipous == 17){
            //--Asesores mixtos ventas/caja--
            uquery="SELECT u.fcus_id id, e.fcem_nombre_completo nombre FROM fc_empleados As e INNER JOIN fc_perfiles As p ON (e.fcpf_id = p.fcpf_id) Inner Join fc_usuarios u On u.fcem_id=e.fcem_id Where u.fcus_estado='Habilitado' and e.fcpf_id In (1,2,3,6,17) ORDER BY u.fcus_nombre;"
        }else{
            //--Todos
            uquery="SELECT u.fcus_id id, e.fcem_nombre_completo nombre FROM fc_empleados As e INNER JOIN fc_perfiles As p ON (e.fcpf_id = p.fcpf_id) Inner Join fc_usuarios u On u.fcem_id=e.fcem_id Where u.fcus_estado='Habilitado' ORDER BY u.fcus_nombre;"
        }
		mysqlConnection.query(uquery, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar usuarios!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                users: rows
            });        
        })
    },
    showidu: (req, res) => {
        //--Usuarios por tipo de perfil
        let iduser=req.params.id, uquery='';
        uquery="Select fcus_id idu From fc_usuarios Where fcus_user="+iduser+" and fcti_id=5;";         

		mysqlConnection.query(uquery, (err, rowu)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar usuarios!"
                })  
            }
            if(rowu.length > 0){
                return res.status(200).send({
                    status: "Success",
                    idus: rowu[0].idu
                }); 
            }else{
                return res.status(200).send({
                    status: "Empty"
                }); 
            }     
        });
    },
    showg: (req, res) => {
        mysqlConnection.query("Select u.fcus_id, u.fcus_nombre, u.fcus_estado, u.fcus_porc_desc, e.fcem_nombre_completo nombre, p.fcpf_nombre perfil From fc_usuarios u Inner Join fc_empleados e On u.fcem_id=e.fcem_id Inner Join fc_perfiles p on e.fcpf_id=p.fcpf_id Where u.fcus_estado='Habilitado' Order By e.fcem_nombre_completo;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar usuarios!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                users: rows
            });        
        })
    },
    showtp: (req, res) => {
        mysqlConnection.query("Select fcti_id id, fcti_nombre nombre from fc_tipos Order by fcti_id;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipos de usuarios!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tipos: rows
            });        
        })
    },
    showpf: (req, res) => {
        mysqlConnection.query("Select fcpf_id id, fcpf_nombre nombre from fc_perfiles Order by fcpf_id;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar perfiles de usuarios!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                profile: rows
            });        
        })
    },
    showima: (req, res) => {
        let codusr = req.params.id, imgname='avatar.jpg';
        mysqlConnection.query("SELECT fcus_icon icon FROM fc_usuarios WHERE fcus_id = "+codusr+";", (err, user)=>{
            if(err){
                console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar usuario específico!"
                })  
            }

            //--Validar si encuentra usuario--
            if (user.length > 0) {
                imgname = user[0].icon;
            }
            //console.log('image: ' + imgname)
            const pathImage = path.resolve(`./uploads/users/${imgname}`);
      
            if(fs.existsSync(pathImage)){
                return res.sendFile(pathImage)
            }else{
                return res.status(200).send({
                    status: "Empty",
                    message: "No Existe avatar ni imagen de usuario"
                });
            }
        });
    },
    showmrg: (req, res) => {
        let codusr = req.params.id;
        mysqlConnection.query("SELECT fcus_icon icon FROM fc_usuarios WHERE fcus_id = "+codusr+";", (err, user)=>{
            if(err){
                console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar usuario específico!"
                })  
            }

            //--Validar si encuentra usuario--
            if (user.length > 0) {
                imgname = user[0].icon;
            }

            const pathImage = path.resolve(`./uploads/users/${imgname}`);
      
            if(fs.existsSync(pathImage)){
                return res.sendFile(pathImage)
            }else{
                return res.status(200).send({
                    status: "Empty",
                    message: "No Existe avatar ni imagen de usuario"
                });
            }
        });
    }
} 

function saveImage(namef, file){
    let noriginal = file[0].originalname
    let extFile = noriginal.toString().split('.').pop();
    let newname = namef+'.'+extFile;
    const newPath = `./uploads/users/${newname}`;
    fs.renameSync(file[0].path, newPath);
    return newname;
}

module.exports = controller;