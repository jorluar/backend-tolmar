'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo sucursal--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_nombre = !validator.isEmpty(params.fcsu_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
			//-- Crear objeto de sucursal
            const {fcsu_nombre, fcsu_estado, fcus_id} = params;
            const query = `
                INSERT INTO fc_sucursales (fcsu_nombre, fcsu_estado, fcsu_fecha_crea, fcsu_fecha_mod, fcsu_usuario_mod, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), INTERVAL 6 HOUR), ?, ?);
            `;
            mysqlConnection.query(query, [fcsu_nombre, fcsu_estado, fcus_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar sucursal!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró la sucursal correctamente!",
                    sucursal: rows.insertId
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de una sucursal en específico--//
    update: (req, res) => {
		//--Recoger datos dla sucursal
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombre = !validator.isEmpty(params.fcsu_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombre){
            //--Comprobar si nuevo sucursal existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_sucursales WHERE fcsu_id = "+params.fcsu_id+";", (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar sucursal específico!"
                    })  
                }
                if (rows.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de sucursal
                    const {fcsu_nombre, fcsu_estado, fcus_id, fcsu_id} = params;
                    const query = `
                        UPDATE fc_sucursales SET fcsu_nombre=?, fcsu_estado=?, fcsu_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), INTERVAL 6 HOUR), fcsu_usuario_mod=? WHERE fcsu_id=?;
                    `;
                    //--Actualizar información dla sucursal--//
                    mysqlConnection.query(query, [fcsu_nombre, fcsu_estado, fcus_id, fcsu_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar sucursal!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó la sucursal correctamente!"
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "la sucursal "+params.fcsu_id+" no está registrado!"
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
    //--Información de una sucursal específico--//
    show: (req, res) => { 
        let idma = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_sucursales Where fcsu_id="+idma, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar sucursal!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                sucursal: rows
            });        
        })
    },
    //--Información de todas las sucursales habilitados--//
    showh: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_sucursales Where fcsu_estado='Habilitado' ORDER BY fcsu_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar sucursales!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                sucursal: rows
            });        
        })
    },
    //--Información de todas las sucursales registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_sucursales Order BY fcsu_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar sucursales!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                sucursal: rows
            });        
        })
    },
    //--Información de sucursales para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fcsu_id id, fcsu_nombre nombre FROM fc_sucursales Where fcsu_estado='Habilitado' ORDER BY fcsu_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar sucursales!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                sucursal: rows
            });        
        })
    }
}

module.exports = controller;