'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar una nueva categoría--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_nombre = !validator.isEmpty(params.fcca_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
			//-- Crear objeto de categoría
            const {fcca_codigo, fcca_nombre, fcca_estado, fcds_id, fcus_id} = params;
            const query = `
                INSERT INTO fc_categorias (fcca_codigo, fcca_nombre, fcca_estado, fcca_fecha_crea, fcca_fecha_mod, fcca_usuario_mod, fcds_id, fcus_id) VALUES (?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
            `;
            mysqlConnection.query(query, [fcca_codigo, fcca_nombre, fcca_estado, fcds_id, fcus_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar uana categoría!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró la categoría correctamente!",
                    category: rows.insertId
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de una categoría específica--//
    update: (req, res) => {
		//--Recoger datos dla categoría
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombreup = !validator.isEmpty(params.fcca_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombreup){
            //--Comprobar si nuevo categoría existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_categorias WHERE fcca_id = "+params.fcca_id+";", (err, rowsum)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar categoría específica!"
                    })  
                }
                if (rowsum.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de categoría
                    const {fcca_codigo, fcca_nombre, fcca_estado, fcds_id, fcus_id, fcca_id} = params;
                    const query = `
                        UPDATE fc_categorias SET fcca_codigo=?, fcca_nombre=?, fcca_estado=?, fcca_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcca_usuario_mod=?, fcds_id=? WHERE fcca_id=?;
                    `;
                    //--Actualizar información dla categoría--//
                    mysqlConnection.query(query, [fcca_codigo, fcca_nombre, fcca_estado, fcus_id, fcds_id, fcca_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar categoría!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó la categoría correctamente!",
                            category: rows
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "La categoría "+params.fcca_id+" no está registrado!"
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
    //--Información de una categoría específica--//
    show: (req, res) => { 
        let idct = req.params.id;
        //--Traer ultimo codigo registrado de la categoria
        mysqlConnection.query("select RIGHT(fcpr_codigo, 3) ultimo from fc_productos where fcca_id="+idct+" order by fcpr_codigo desc limit 1", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar último codigo de la tabla productos!"
                })  
            }
            let vultimo = 0;
            if(rows.length > 0){
                vultimo = parseFloat(rows[0].ultimo);
            }

            //--Traer ultimo correlativo registrado en la tabla codificacion de productos
            mysqlConnection.query("select fccp_num_actual corre from fc_codificacion_productos where fcca_id="+idct, (errc, rowsc)=>{
                if(errc){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al consultar correlativo de categoría!"
                    })  
                }
                let vcorre = parseFloat(rowsc[0].corre);

                let vdif = vultimo - vcorre;

                if(vdif > 0){
                    //--Se debe actualizar correlativo de categoria
                    mysqlConnection.query("update fc_codificacion_productos set fccp_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccp_num_actual=fccp_num_actual+1 where fcca_id="+idct, (erru, rowsu)=>{
                        if(erru){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar correlativo de categoría!"
                            })  
                        }
                        //--Devolver codigo final
                        mysqlConnection.query("SELECT concat(d.fcds_codigo, c.fcca_codigo, case when p.fccp_num_actual < 9 then concat('00', p.fccp_num_actual+1) when p.fccp_num_actual >= 9 and p.fccp_num_actual < 99 then concat('0', p.fccp_num_actual+1) else p.fccp_num_actual+1 end) cod FROM fc_categorias c Inner Join fc_divisiones d on c.fcds_id = d.fcds_id Inner Join fc_codificacion_productos p on p.fcca_id = c.fcca_id Where c.fcca_id="+idct, (errf, rowsf)=>{
                            if(errf){
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al crear codigo de producto!"
                                })  
                            }
                            if(rowsf.length > 0){
                                return res.status(200).send({
                                    status: "Success",
                                    type: "Ok",
                                    category: rowsf
                                }); 
                            }else{
                                return res.status(200).send({
                                    status: "Success",
                                    type: "Empty"
                                }); 
                            }       
                        });
                    });
                }else{
                    mysqlConnection.query("SELECT concat(d.fcds_codigo, c.fcca_codigo, case when p.fccp_num_actual < 9 then concat('00', p.fccp_num_actual+1) when p.fccp_num_actual >= 9 and p.fccp_num_actual < 99 then concat('0', p.fccp_num_actual+1) else p.fccp_num_actual+1 end) cod FROM fc_categorias c Inner Join fc_divisiones d on c.fcds_id = d.fcds_id Inner Join fc_codificacion_productos p on p.fcca_id = c.fcca_id Where c.fcca_id="+idct, (errf, rowsf)=>{
                        if(errf){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al crear codigo de producto!"
                            })  
                        }
                        if(rowsf.length > 0){
                            return res.status(200).send({
                                status: "Success",
                                type: "Ok",
                                category: rowsf
                            }); 
                        }else{
                            return res.status(200).send({
                                status: "Success",
                                type: "Empty"
                            }); 
                        }       
                    });
                }
            });
        });
    },
    //--Información de todas las unidades de medida registradas--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT c.*, d.fcds_nombre division FROM fc_categorias c Inner Join fc_divisiones d on c.fcds_id=d.fcds_id Order BY c.fcca_nombre;", (error, rows)=>{
            if(error){
                //console.log('CAT ERRR' + error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar categoría!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                category: rows
            });        
        })
    },
    //--Información de categoría para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fcca_id id, fcca_nombre nombre FROM fc_categorias ORDER BY fcca_nombre;", (error, rows)=>{
            if(error){
                //console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar categoría!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                category: rows
            });        
        })
    }
}

module.exports = controller;