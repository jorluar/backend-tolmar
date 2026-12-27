'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo proveedor--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos
		try{
            var validate_nombre = !validator.isEmpty(params.fcpv_nombre);
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}); 
        }
		if(validate_nombre){
            //-- Crear objeto de proveedor
            const {fcpv_nombre, fcpv_rtn, fcpv_direccion, fcpv_telefono, fcpv_correo, fcpv_web, fcpv_nombre_contacto, fcpv_tel_contacto, fcpv_estado, fcus_id} = params;
            const query = `
            INSERT INTO fc_proveedores (fcpv_nombre, fcpv_rtn, fcpv_direccion, fcpv_telefono, fcpv_correo, fcpv_web, fcpv_nombre_contacto, fcpv_tel_contacto, fcpv_estado, fcpv_fecha_crea, fcpv_fecha_mod, fcpv_usuario_mod, fcus_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
            `;
            if(fcpv_rtn){
                console.log('con RTN')
                //--Verificar si existe registrada el RTN que llega via post
                mysqlConnection.query("SELECT * FROM fc_proveedores WHERE fcpv_rtn = '"+fcpv_rtn+"';", (err, rowpv)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al buscar proveedor específico!"
                        })  
                    }
                    if (rowpv.length > 0) {
                        return res.status(200).send({
                            status: "Success",
                            type: "ExRtn"
                        }); 
                    }else{
                        mysqlConnection.query(query, [fcpv_nombre, fcpv_rtn, fcpv_direccion, fcpv_telefono, fcpv_correo, fcpv_web, fcpv_nombre_contacto, fcpv_tel_contacto, fcpv_estado, fcus_id, fcus_id], (err, rows)=>{
                            if(err){
                                console.log('error: ' + err)
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al registrar proveedor!",
                                    error: err
                                })  
                            }
                            return res.status(200).send({
                                status: "Success",
                                type: "Ok",
                                message: "Se registró el proveedor correctamente!",
                                supplier: rows.insertId
                            });  
                        });
                    }
                });
            }else{
                //console.log('SIN RTN')
                mysqlConnection.query(query, [fcpv_nombre, fcpv_rtn, fcpv_direccion, fcpv_telefono, fcpv_correo, fcpv_web, fcpv_nombre_contacto, fcpv_tel_contacto, fcpv_estado, fcus_id, fcus_id], (err, rows)=>{
                    if(err){
                        //console.log('error: ' + err)
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al registrar proveedor!",
                            error: err
                        })  
                    }
                    //console.log('todo ok')
                    return res.status(200).send({
                        status: "Success",
                        type: "Ok",
                        message: "Se registró el proveedor correctamente!",
                        supplier: rows.insertId
                    });  
                });
            }
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de un proveedor en específico--//
    update: (req, res) => {
		//--Recoger datos del proveedor
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombre = !validator.isEmpty(params.fcpv_nombre);                    
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombre){
            //--Comprobar si nuevo proveedor existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_proveedores WHERE fcpv_id = "+params.fcpv_id+";", (err, supplier)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar proveedor específico!"
                    })  
                }
                if (supplier.length > 0) {
                    //-- Si existe -- //
                    //-- Crear objeto de proveedor
                    const {fcpv_id, fcpv_nombre, fcpv_rtn, fcpv_direccion, fcpv_telefono, fcpv_correo, fcpv_web, fcpv_nombre_contacto, fcpv_tel_contacto, fcpv_estado, fcus_id} = params;
                    const query = `
                        UPDATE fc_proveedores SET fcpv_nombre=?, fcpv_rtn=?, fcpv_direccion=?, fcpv_telefono=?, fcpv_correo=?, fcpv_web=?, fcpv_nombre_contacto=?, fcpv_tel_contacto=?, fcpv_estado=?, fcpv_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcpv_usuario_mod=? WHERE fcpv_id=?;
                    `;
                    //--Actualizar información del proveedor--//
                    mysqlConnection.query(query, [fcpv_nombre, fcpv_rtn, fcpv_direccion, fcpv_telefono, fcpv_correo, fcpv_web, fcpv_nombre_contacto, fcpv_tel_contacto, fcpv_estado, fcus_id, fcpv_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar proveedor!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó el proveedor correctamente!"
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "El proveedor "+params.fcpv_id+" no está registrado!"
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
    //--Información de un proveedor específico--//
    show: (req, res) => { 
        let idprov = req.params.id;
        
		mysqlConnection.query("SELECT * FROM fc_proveedores p INNER JOIN fc_usuarios u On p.fcus_id = u.fcus_id Where p.fcpv_id="+idprov, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar proveedor!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    supplier: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de todos los proveedores habilitados--//
    showh: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_proveedores Where fcpv_estado='Habilitado' ORDER BY fcpv_nombre limit 20000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar proveedores!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                supplier: rows
            });        
        })
    },
    //--Información de todos los proveedores habilitados para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fcpv_id id, fcpv_nombre nombre FROM fc_proveedores Where fcpv_estado='Habilitado' ORDER BY fcpv_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar proveedores!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                supplier: rows
            });        
        })
    },
    //--Información de todos los proveedores para select--//
    showslp: (req, res) => {
		mysqlConnection.query("SELECT fcpv_id id, fcpv_nombre nombre FROM fc_proveedores ORDER BY fcpv_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar proveedores!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                supplier: rows
            });        
        })
    },
    //--Información de todos los proveedores para select de reporte--//
    showslr: (req, res) => {
		mysqlConnection.query("SELECT fcpv_id id, fcpv_nombre nombre FROM fc_proveedores ORDER BY fcpv_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar proveedores!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                supplier: rows
            });        
        })
    },
    //--Información de todos los proveedores registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_proveedores ORDER BY fcpv_nombre limit 20000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar proveedores!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                supplier: rows
            });        
        })
    },
    //--Información de proveedores para reporte--//
    showprovr: (req, res) => {
		mysqlConnection.query("Select fcpv_id ID, fcpv_nombre NOMBRE, fcpv_rtn RTN, fcpv_direccion DIRECCION, fcpv_telefono TELEFONO, fcpv_correo CORREO, fcpv_web WEB, fcpv_nombre_contacto CONTACTO, fcpv_tel_contacto NO_CONTACTO, fcpv_estado ESTADO From fc_proveedores Order By fcpv_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar proveedores para reporte!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    supplier: rows,
                    type: 'Ok'
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: 'Empty'
                });
            }        
        });
    }
}

module.exports = controller;