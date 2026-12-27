'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo tipo de deducción--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_nombre = !validator.isEmpty(params.fctd_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
			//-- Crear objeto de tipo de deducción
            const {fctd_nombre, fctd_estado, fcus_id} = params;
            const query = `
                INSERT INTO fc_tipo_deduccion (fctd_nombre, fctd_estado, fctd_fecha_crea, fctd_fecha_mod, fctd_usuario_mod, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), INTERVAL 6 HOUR), ?, ?);
            `;
            mysqlConnection.query(query, [fctd_nombre, fctd_estado, fcus_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar tipo de deducción!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró el tipo de deducción correctamente!"
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de una tipo de deducción en específico--//
    update: (req, res) => {
		//--Recoger datos del tipo de deducción
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombre = !validator.isEmpty(params.fctd_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombre){
            //--Comprobar si nuevo tipo de deducción existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_tipo_deduccion WHERE fctd_id = "+params.fctd_id+";", (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar tipo de deducción específico!"
                    })  
                }
                if (rows.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de tipo de deducción
                    const {fctd_nombre, fctd_estado, fcus_id, fctd_id} = params;
                    const query = `
                        UPDATE fc_tipo_deduccion SET fctd_nombre=?, fctd_estado=?, fctd_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), INTERVAL 6 HOUR), fctd_usuario_mod=? WHERE fctd_id=?;
                    `;
                    //--Actualizar información del tipo de deducción--//
                    mysqlConnection.query(query, [fctd_nombre, fctd_estado, fcus_id, fctd_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar tipo de deducción!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó el tipo de deducción correctamente!"
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "el tipo de deducción "+params.fctd_id+" no está registrado!"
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
    //--Información de una tipo de deducción específico--//
    show: (req, res) => { 
        let idti = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_tipo_deduccion Where fctd_id="+idti, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipo de deducción!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tpdeduccion: rows
            });        
        })
    },
    //--Información de todas las tipo de deducciónes registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_tipo_deduccion Order BY fctd_id;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipo de deducciónes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tpdeduccion: rows
            });        
        })
    },
    //--Información de tipo de deduccións para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fctd_id id, fctd_nombre nombre FROM fc_tipo_deduccion Where fctd_estado='Habilitado' ORDER BY fctd_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipo de deduccións!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tpdeduccion: rows
            });        
        })
    }
}

module.exports = controller;