'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo unidad de medida--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_nombre = !validator.isEmpty(params.fcun_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
			//-- Crear objeto de unidad de medida
            const {fcun_nombre, fcun_abreviatura, fcus_id} = params;
            const query = `
                INSERT INTO fc_unidades_medida (fcun_nombre, fcun_abreviatura, fcun_fecha_crea, fcun_fecha_mod, fcun_usuario_mod, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
            `;
            mysqlConnection.query(query, [fcun_nombre, fcun_abreviatura, fcus_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar unidad de medida!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró la unidad de medida correctamente!",
                    unimed: rows.insertId
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de una unidad de medida específica--//
    update: (req, res) => {
		//--Recoger datos dla unidad de medida
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombreup = !validator.isEmpty(params.fcun_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombreup){
            //--Comprobar si nuevo unidad de medida existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_unidades_medida WHERE fcun_id = "+params.fcun_id+";", (err, rowsum)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar unidad de medida específica!"
                    })  
                }
                if (rowsum.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de unidad de medida
                    const {fcun_nombre, fcun_abreviatura, fcus_id, fcun_id} = params;
                    const query = `
                        UPDATE fc_unidades_medida SET fcun_nombre=?, fcun_abreviatura=?, fcun_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcun_usuario_mod=? WHERE fcun_id=?;
                    `;
                    //--Actualizar información dla unidad de medida--//
                    mysqlConnection.query(query, [fcun_nombre, fcun_abreviatura, fcus_id, fcun_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar unidad de medida!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó la unidad de medida correctamente!",
                            unimed: rows
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "La unidad de medida "+params.fcun_id+" no está registrado!"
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
    //--Información de una unidad de medida específica--//
    show: (req, res) => { 
        let idum = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_unidades_medida Where fcun_id="+idum, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar unidad de medida!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                unimed: rows
            });        
        })
    },
    //--Información de todas las unidades de medida registradas--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_unidades_medida Order BY fcun_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar unidad de medida!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                unimed: rows
            });        
        })
    },
    //--Información de unidad de medida para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fcun_id id, fcun_nombre nombre FROM fc_unidades_medida ORDER BY fcun_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar unidad de medida!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                unimed: rows
            });        
        })
    }
}

module.exports = controller;