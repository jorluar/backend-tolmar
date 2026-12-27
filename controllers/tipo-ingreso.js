'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo tipo de ingreso--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_nombre = !validator.isEmpty(params.fcti_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
			//-- Crear objeto de tipo de ingreso
            const {fcti_nombre, fcti_estado, fcus_id} = params;
            const query = `
                INSERT INTO fc_tipo_ingreso (fcti_nombre, fcti_estado, fcti_fecha_crea, fcti_fecha_mod, fcti_usuario_mod, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
            `;
            mysqlConnection.query(query, [fcti_nombre, fcti_estado, fcus_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar tipo de ingreso!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró el tipo de ingreso correctamente!"
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de una tipo de ingreso en específico--//
    update: (req, res) => {
		//--Recoger datos del tipo de ingreso
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombre = !validator.isEmpty(params.fcti_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombre){
            //--Comprobar si nuevo tipo de ingreso existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_tipo_ingreso WHERE fcti_id = "+params.fcti_id+";", (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar tipo de ingreso específico!"
                    })  
                }
                if (rows.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de tipo de ingreso
                    const {fcti_nombre, fcti_estado, fcus_id, fcti_id} = params;
                    const query = `
                        UPDATE fc_tipo_ingreso SET fcti_nombre=?, fcti_estado=?, fcti_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcti_usuario_mod=? WHERE fcti_id=?;
                    `;
                    //--Actualizar información del tipo de ingreso--//
                    mysqlConnection.query(query, [fcti_nombre, fcti_estado, fcus_id, fcti_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar tipo de ingreso!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó el tipo de ingreso correctamente!"
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "el tipo de ingreso "+params.fcti_id+" no está registrado!"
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
    //--Información de una tipo de ingreso específico--//
    show: (req, res) => { 
        let idti = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_tipo_ingreso Where fcti_id="+idti, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipo de ingreso!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tpingreso: rows
            });        
        })
    },
    //--Información de todas las tipo de ingresoes registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_tipo_ingreso Order BY fcti_id;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipo de ingresoes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tpingreso: rows
            });        
        })
    },
    //--Información de tipo de ingresos para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fcti_id id, fcti_nombre nombre FROM fc_tipo_ingreso Where fcti_estado='Habilitado' ORDER BY fcti_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipo de ingresos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tpingreso: rows
            });        
        })
    }
}

module.exports = controller;