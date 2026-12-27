'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo vehiculo--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_nombre = !validator.isEmpty(params.fctr_tipo);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
			//-- Crear objeto de vehículo
            const {fctr_tipo, fctr_marca, fctr_anio, fctr_descripcion, fctr_estado, fcus_id} = params;
            const query = `
                INSERT INTO fc_vehiculos (fctr_tipo, fctr_marca, fctr_anio, fctr_descripcion, fctr_estado, fctr_fecha_crea, fctr_fecha_mod, fctr_usuario_mod, fcus_id) VALUES (?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
            `;
            mysqlConnection.query(query, [fctr_tipo, fctr_marca, fctr_anio, fctr_descripcion, fctr_estado, fcus_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar vehículo!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró el vehículo correctamente!",
                    vehiculo: rows.insertId
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de un vehiculo en específico--//
    update: (req, res) => {
		//--Recoger datos del vehículo
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombreup = !validator.isEmpty(params.fctr_tipo);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombreup){
            //--Comprobar si nuevo vehículo existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_vehiculos WHERE fctr_id = "+params.fctr_id+";", (err, rowvh)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar vehículo específico!"
                    })  
                }
                if (rowvh.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de vehículo
                    const {fctr_tipo, fctr_marca, fctr_anio, fctr_descripcion, fctr_estado, fcus_id, fctr_id} = params;
                    const query = `
                        UPDATE fc_vehiculos SET fctr_tipo=?, fctr_marca=?, fctr_anio=?, fctr_descripcion=?, fctr_estado=?, fctr_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fctr_usuario_mod=? WHERE fctr_id=?;
                    `;
                    //--Actualizar información del vehículo--//
                    mysqlConnection.query(query, [fctr_tipo, fctr_marca, fctr_anio, fctr_descripcion, fctr_estado, fcus_id, fctr_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar vehículo!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó el vehículo correctamente!",
                            vehiculo: rows
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "El vehículo "+params.fctr_id+" no está registrado!"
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
    //--Información de un vehiculo específico--//
    show: (req, res) => { 
        let idavh = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_vehiculos Where fctr_id="+idavh, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar vehículo!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                vehiculo: rows
            });        
        })
    },
    
    //--Información de todos los vehiculos registrados--// 
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_vehiculos Order BY fctr_tipo;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar vehiculos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                vehiculo: rows
            });        
        })
    },
    //--Información de vehiculos para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fctr_id id, concat(fctr_tipo,'-',fctr_marca,'-',fctr_anio) nombre FROM fc_vehiculos Where fctr_estado='Habilitado' ORDER BY fctr_id;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar vehiculos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                vehiculo: rows
            });        
        })
    }
}

module.exports = controller;