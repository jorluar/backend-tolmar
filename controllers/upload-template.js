'use strict'
const mysqlConnection = require('../database/db.js');

const controller = {
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const dataTemplate = req.body;
        var numce=1;
        
        //--Revisar si se encontraron identidades ya registradas--
        mysqlConnection.query("Truncate table shc_temp_reg_duplicados;", (err, row)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al vaciar tabla temporal de identidades duplicadas!"
                })  
            }
            dataTemplate.forEach((celda) => {
                let tipo = celda.tipo;  
                if(tipo == 'Estudiante'){
                    const query = `
                        INSERT INTO shc_estudiantes (shces_primer_nombre, shces_segundo_nombre, shces_primer_apellido, shces_segundo_apellido, shces_identidad, shces_direccion, shces_telefono, shces_correo, shces_fecha_nacimiento, shces_sexo, shces_nombre_padre, shces_nombre_madre, shces_nombre_encargado, shces_nombre_completo, shces_estado, shces_fecha_crea, shces_fecha_mod, shces_usuario_mod, shcdo_id, shcgr_id, shcus_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Habilitado', DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, 1, ?, ?);
                    `;
                    //--Verificar si no existe registrada la identidad que llega via post
                    mysqlConnection.query("SELECT * FROM shc_estudiantes WHERE shces_identidad = "+celda.ide+";", (err, rowes)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al buscar estudiante específico!"
                            })  
                        }
                        if (rowes.length <= 0) {
                            mysqlConnection.query(query, [celda.pn, celda.sn, celda.pa, celda.sa, celda.ide, celda.dir, celda.tel, celda.cor, celda.fn, celda.sex, celda.np, celda.nm, celda.ne, celda.nomc, celda.usr, celda.gr, celda.usr], (err, rows)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar estudiante.",
                                        error: err
                                    }); 
                                }      
                            });
                        }else{
                            numce+=1;
                            let vcelda = 'E'+numce;
                            //--Registrar en tabla temporal la identidad duplicada--//
                            mysqlConnection.query("Insert Into shc_temp_reg_duplicados (shctr_duplicado, shctr_celda) Values (?,?);",[celda.ide,vcelda], (err, rowes)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar identidad duplicada!"
                                    })  
                                }
                            });
                        }
                    });
                }else if(tipo == 'Maestro'){
                    const query = `
                        INSERT INTO shc_tutores_maestros (shctu_primer_nombre, shctu_segundo_nombre, shctu_primer_apellido, shctu_segundo_apellido, shctu_identidad, shctu_direccion, shctu_telefono, shctu_correo, shctu_fecha_nacimiento, shctu_tipo, shctu_nombre_completo, shctu_estado, shctu_tipo_docencia, shctu_fecha_crea, shctu_fecha_mod, shctu_usuario_mod, shcdo_id, shcus_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'Habilitado', ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, 1, ?);
                    `;
                    //--Verificar si no existe registrada la identidad que llega via post
                    mysqlConnection.query("SELECT * FROM shc_tutores_maestros WHERE shctu_identidad = "+celda.ide+";", (err, rowtu)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al buscar maestro específico!"
                            }); 
                        }
                        if (rowtu.length <= 0) {
                            mysqlConnection.query(query, [celda.pn, celda.sn, celda.pa, celda.sa, celda.ide, celda.dir, celda.tel, celda.cor, celda.fn, celda.nomc, celda.tdoc, celda.usr, celda.usr], (err, rows)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar maestro!",
                                        error: err
                                    })   
                                }
                            });
                        }else{
                            numce+=1;
                            let vcelda = 'E'+numce;
                            //--Registrar en tabla temporal la identidad duplicada--//
                            mysqlConnection.query("Insert Into shc_temp_reg_duplicados (shctr_duplicado, shctr_celda) Values (?,?);",[celda.ide,vcelda], (errt, rowt)=>{
                                if(errt){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar identidad duplicada!"
                                    }); 
                                }
                            });
                        }
                    });
                }else{
                    const query = `
                        INSERT INTO shc_materias (shcma_nombre, shcma_descripcion, shcma_estado, shcus_id) VALUES (?, ?, 'Habilitado', ?);
                    `;
                    //--Verificar si no existe registrada la materia que llega via post
                    mysqlConnection.query("SELECT * FROM shc_materias WHERE shcma_nombre = '"+celda.nombre+"';", (err, rowma)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al buscar maestro específico!"
                            }); 
                        }
                        if (rowma.length <= 0) {
                            mysqlConnection.query(query, [celda.nombre, celda.desc, celda.usr], (err, rows)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar materia!",
                                        error: err
                                    })   
                                }
                            });
                        }else{
                            numce+=1;
                            let vcelda = 'A'+numce;
                            //--Registrar en tabla temporal la identidad duplicada--//
                            mysqlConnection.query("Insert Into shc_temp_reg_duplicados (shctr_duplicado, shctr_celda) Values (?,?);",[celda.nombre,vcelda], (err, rowes)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar materia duplicada!"
                                    })  
                                }
                            });
                        }
                    });
                }
            });	
        });
        return res.status(200).send({
            status: "Success",
            message: "Se registró la plantilla correctamente!"
        });
	},
    show: (req, res)=>{
         //--Revisar si se encontraron identidades ya registradas--
         mysqlConnection.query("SELECT shctr_duplicado dup, shctr_celda celda FROM shc_temp_reg_duplicados Order By shctr_celda;", (err, rowdps)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar identidades duplicadas!"
                })  
            }
            if(rowdps.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    regdup: rowdps
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }
        });
    }
}

module.exports = controller;